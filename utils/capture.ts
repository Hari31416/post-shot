import {
  TARGET_ATTR,
  type CaptureRequest,
  type CaptureResponse,
} from "./messages";
import type { OutputMode } from "./settings";
import type { SiteConfig } from "./sites";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));

const MORE_TEXT = /^(…|\.\.\.)?\s*(see|show)?\s*more$/i;

/** Click "…more" toggles so the full text is rendered. */
async function expandPost(post: HTMLElement, site: SiteConfig) {
  const toggles = new Set<HTMLElement>();
  for (const sel of site.expand) {
    post.querySelectorAll<HTMLElement>(sel).forEach((el) => toggles.add(el));
  }
  // Text fallback. Anchors are skipped because they navigate away.
  post
    .querySelectorAll<HTMLElement>('button, [role="button"], span')
    .forEach((el) => {
      if (MORE_TEXT.test(el.textContent?.trim() ?? "")) toggles.add(el);
    });
  // A click bubbles up, so clicking a toggle and its parent would fire the
  // handler twice and collapse the text again. Keep only the innermost.
  for (const el of [...toggles]) {
    if ([...toggles].some((o) => o !== el && el.contains(o))) toggles.delete(el);
  }
  if (toggles.size === 0) return;
  toggles.forEach((el) => el.click());
  await sleep(300);
}

/** Wait (bounded) for images in the post to finish loading. */
async function waitForImages(post: HTMLElement) {
  const pending = [...post.querySelectorAll("img")]
    .filter((img) => !img.complete)
    .map((img) => img.decode().catch(() => {}));
  await Promise.race([Promise.all(pending), sleep(2000)]);
}

/**
 * Fixed and sticky elements (top bars, cookie banners) stay at viewport
 * coordinates and would paint over the post. Hide the ones that overlap it.
 */
function hideOverlays(post: HTMLElement): () => void {
  const postRect = post.getBoundingClientRect();
  const hidden: [HTMLElement, string][] = [];
  document.body.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (post.contains(el) || el.contains(post)) return;
    const pos = getComputedStyle(el).position;
    if (pos !== "fixed" && pos !== "sticky") return;
    const r = el.getBoundingClientRect();
    const overlaps =
      r.right > postRect.left &&
      r.left < postRect.right &&
      r.bottom > postRect.top &&
      r.top < postRect.bottom;
    if (!overlaps) return;
    hidden.push([el, el.style.visibility]);
    el.style.visibility = "hidden";
  });
  return () => hidden.forEach(([el, v]) => (el.style.visibility = v));
}

function base64ToBlob(base64: string): Blob {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: "image/png" });
}

/** Returns the post rendered as a PNG, however tall it is. */
export async function capturePost(
  post: HTMLElement,
  site: SiteConfig,
  /** Called right before the shot, to hide extension UI. */
  beforeShot?: () => void,
): Promise<Blob> {
  await expandPost(post, site);
  await waitForImages(post);
  // Expanding text often moves focus into the post. After a key press Chrome
  // draws a focus ring on it, and that would end up in the image.
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && post.contains(focused)) focused.blur();
  const restore = hideOverlays(post);
  const { scrollX, scrollY } = window;
  post.setAttribute(TARGET_ATTR, "");
  try {
    beforeShot?.();
    await frame();
    await frame();
    const r = post.getBoundingClientRect();
    const clip = {
      x: Math.floor(r.left + window.scrollX),
      y: Math.floor(r.top + window.scrollY),
      width: Math.ceil(r.width),
      height: Math.ceil(r.height),
    };
    const req: CaptureRequest = {
      type: "capture",
      clip,
      viewportWidth: window.innerWidth,
    };
    const res: CaptureResponse = await browser.runtime.sendMessage(req);
    if (!res.ok) throw new Error(res.error);
    return base64ToBlob(res.base64);
  } finally {
    post.removeAttribute(TARGET_ATTR);
    restore();
    // Resizing the viewport during capture can reset the scroll position.
    window.scrollTo(scrollX, scrollY);
  }
}

export interface DeliverResult {
  /** Undefined when the mode did not ask for it. */
  copied?: boolean;
  saved?: boolean;
}

async function copyToClipboard(blob: Blob): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch (e) {
    console.warn("[post-shot] clipboard write failed", e);
    return false;
  }
}

function saveAsFile(blob: Blob, filename: string): boolean {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  } catch (e) {
    console.warn("[post-shot] download failed", e);
    return false;
  }
}

/** Does what the mode asks. One failing does not block the other. */
export async function deliver(
  blob: Blob,
  filename: string,
  mode: OutputMode,
): Promise<DeliverResult> {
  const result: DeliverResult = {};
  if (mode !== "file") result.copied = await copyToClipboard(blob);
  if (mode !== "clipboard") result.saved = saveAsFile(blob, filename);
  return result;
}

/** One line for the toast, and whether it should read as an error. */
export function describe({ copied, saved }: DeliverResult): {
  msg: string;
  error: boolean;
} {
  const asked = [copied, saved].filter((v) => v !== undefined);
  if (asked.every(Boolean)) {
    const what =
      copied && saved ? "Copied and saved" : copied ? "Copied" : "Saved";
    return { msg: what, error: false };
  }
  if (asked.some(Boolean)) {
    return {
      msg: copied
        ? "Copied (download failed)"
        : "Saved (clipboard was blocked)",
      error: false,
    };
  }
  return {
    msg:
      copied === undefined
        ? "Captured, but saving the file failed"
        : saved === undefined
          ? "Captured, but the clipboard blocked the copy"
          : "Captured, but copy and save both failed",
    error: true,
  };
}
