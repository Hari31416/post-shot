import { capturePost, deliver, describe } from "../utils/capture";
import { getOutputMode } from "../utils/settings";
import { SITES, siteForHost } from "../utils/sites";
import { createUi } from "../utils/ui";

/** The button shows only while the pointer is this close to a post's top. */
const BAND_PX = 72;
/** Press c twice within this window to capture the post under the pointer. */
const DOUBLE_TAP_MS = 400;

/** True when a key press is going into a text field, not to the page. */
function isTyping(e: KeyboardEvent): boolean {
  const t = e.composedPath()[0] as HTMLElement | undefined;
  return !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
}

function stamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

export default defineContentScript({
  matches: SITES.flatMap((s) => s.hosts.map((h) => `https://${h}/*`)),
  // The listeners are delegated and cheap, so start before the page's own
  // scripts instead of waiting for it to go idle.
  runAt: "document_start",
  main() {
    const site = siteForHost(location.hostname);
    if (!site) return;

    const ui = createUi();
    let current: HTMLElement | null = null;
    let busy = false;
    let pending: MouseEvent | null = null;
    let raf = 0;
    let pointer: { x: number; y: number } | null = null;
    let lastTap = 0;

    const clear = () => {
      current = null;
      ui.hide();
    };

    const onPointer = () => {
      raf = 0;
      const e = pending;
      pending = null;
      if (!e || busy) return;
      const post = (e.target as Element).closest?.<HTMLElement>(site.post);
      if (!post) return clear();
      const r = post.getBoundingClientRect();
      if (e.clientY - Math.max(r.top, 0) > BAND_PX) return clear();
      current = post;
      ui.placeAt(r);
    };

    document.addEventListener(
      "mousemove",
      (e) => {
        pointer = { x: e.clientX, y: e.clientY };
        // Over the button itself: leave it where it is.
        if (e.composedPath().includes(ui.host)) return;
        pending = e;
        if (!raf) raf = requestAnimationFrame(onPointer);
      },
      { passive: true },
    );
    // The button is pinned to the viewport, so it would drift off its post.
    // Hide it on scroll and let the next pointer move bring it back.
    const onViewportChange = () => {
      if (!busy) clear();
    };
    window.addEventListener("scroll", onViewportChange, {
      passive: true,
      capture: true,
    });
    window.addEventListener("resize", onViewportChange, { passive: true });

    const capture = async (post: HTMLElement) => {
      if (busy) return;
      busy = true;
      ui.setBusy(true);
      ui.hide();
      ui.toast("Capturing…", { sticky: true });
      try {
        // Hide our own UI right before the shot so it is not in the image.
        const blob = await capturePost(post, site, () => ui.setVisible(false));
        ui.setVisible(true);
        const mode = await getOutputMode();
        const result = await deliver(blob, `${site.name}-${stamp()}.png`, mode);
        const { msg, error } = describe(result);
        ui.toast(msg, { error });
      } catch (err) {
        console.error("[post-shot]", err);
        ui.setVisible(true);
        ui.toast(err instanceof Error ? err.message : "Capture failed", {
          error: true,
        });
      } finally {
        busy = false;
        ui.setBusy(false);
      }
    };

    ui.button.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (current) void capture(current);
    });

    // "c c" captures the post under the pointer. Any other key in between,
    // a modifier, or typing in a text field cancels the first tap.
    document.addEventListener(
      "keydown",
      (e) => {
        const plainC =
          e.code === "KeyC" &&
          !e.repeat &&
          !(e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) &&
          !isTyping(e);
        if (!plainC) {
          lastTap = 0;
          return;
        }
        const now = performance.now();
        if (now - lastTap > DOUBLE_TAP_MS) {
          lastTap = now;
          return;
        }
        lastTap = 0;
        if (!pointer) return;
        const el = document.elementFromPoint(pointer.x, pointer.y);
        const post =
          el === ui.host ? current : el?.closest<HTMLElement>(site.post);
        if (post) void capture(post);
      },
      { capture: true },
    );
  },
});
