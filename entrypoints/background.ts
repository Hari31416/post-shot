import {
  TARGET_ATTR,
  type CaptureRequest,
  type CaptureResponse,
  type Clip,
} from "../utils/messages";

// Chrome caps a captured surface at roughly 16k px per side.
const MAX_SIDE = 16000;
const TARGET_SCALE = 2;
const SETTLE_MS = 300;

async function captureClip(
  tabId: number,
  initial: Clip,
  viewportWidth: number,
): Promise<string> {
  const target = { tabId };
  const send = <T = unknown>(method: string, params?: object) =>
    browser.debugger.sendCommand(target, method, params) as Promise<T>;

  // Growing the viewport can reflow the page, so re-read where the post is.
  const measure = async (): Promise<Clip> => {
    const r = await send<{ result: { value: Clip } }>("Runtime.evaluate", {
      returnByValue: true,
      expression: `(() => {
        const el = document.querySelector("[${TARGET_ATTR}]");
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          x: Math.floor(r.left + scrollX),
          y: Math.floor(r.top + scrollY),
          width: Math.ceil(r.width),
          height: Math.ceil(r.height),
        };
      })()`,
    });
    return r.result.value ?? initial;
  };
  const setViewportHeight = (height: number) =>
    send("Emulation.setDeviceMetricsOverride", {
      width: viewportWidth, // 0 would disable the whole override
      height: Math.ceil(height),
      deviceScaleFactor: 1,
      mobile: false,
    });

  // After a resize the compositor needs a couple of frames to produce a
  // surface at the new size. Capturing earlier races it and tiles.
  const settle = async () => {
    await send("Runtime.evaluate", {
      awaitPromise: true,
      expression:
        "new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))",
    });
    await new Promise((r) => setTimeout(r, SETTLE_MS));
  };

  await browser.debugger.attach(target, "1.3");
  try {
    // If the clip extends past the viewport's height, Chrome repeats the
    // top viewport-height of it down the image. Make the viewport tall
    // enough to hold the whole post before capturing.
    await setViewportHeight(initial.y + initial.height);
    await settle();
    let clip = await measure();
    if (clip.y + clip.height > initial.y + initial.height) {
      await setViewportHeight(clip.y + clip.height);
      await settle();
      clip = await measure();
    }
    const scale = Math.min(
      TARGET_SCALE,
      MAX_SIDE / clip.height,
      MAX_SIDE / clip.width,
    );
    const res = await send<{ data: string }>("Page.captureScreenshot", {
      format: "png",
      fromSurface: true,
      captureBeyondViewport: true,
      clip: { ...clip, scale },
    });
    return res.data;
  } finally {
    await send("Emulation.clearDeviceMetricsOverride").catch(() => {});
    await browser.debugger.detach(target).catch(() => {});
  }
}

export default defineBackground(() => {
  browser.runtime.onMessage.addListener(
    (
      msg: CaptureRequest,
      sender,
      sendResponse: (r: CaptureResponse) => void,
    ) => {
      if (msg?.type !== "capture" || sender.tab?.id == null) return false;
      captureClip(sender.tab.id, msg.clip, msg.viewportWidth)
        .then((base64) => sendResponse({ ok: true, base64 }))
        .catch((e: unknown) => {
          console.error("[post-shot] capture failed", e);
          sendResponse({
            ok: false,
            error: e instanceof Error ? e.message : String(e),
          });
        });
      return true; // keep the channel open for the async response
    },
  );
});
