const CSS = `
:host { all: initial; }
button {
  position: fixed; z-index: 2147483647; display: none;
  width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%;
  background: rgba(17,17,17,.4); color: #fff; cursor: pointer;
  align-items: center; justify-content: center;
  transition: background .12s;
}
button.on { display: flex; }
button:hover { background: rgba(17,17,17,.9); }
button[disabled] { cursor: progress; }
svg { width: 13px; height: 13px; }
.toast {
  position: fixed; z-index: 2147483647; right: 16px; bottom: 16px;
  padding: 8px 12px; border-radius: 8px; background: #111; color: #fff;
  font: 13px/1.3 system-ui, sans-serif; opacity: 0;
  transition: opacity .15s; pointer-events: none; max-width: 320px;
}
.toast.on { opacity: 1; }
.toast.err { background: #b3261e; }
`;

const ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>`;

export interface ToastOptions {
  error?: boolean;
  /** Stay until replaced, instead of fading after a couple of seconds. */
  sticky?: boolean;
}

export interface Ui {
  host: HTMLElement;
  button: HTMLButtonElement;
  placeAt(rect: DOMRect): void;
  hide(): void;
  /** Hide or show everything, so none of it lands in a screenshot. */
  setVisible(visible: boolean): void;
  setBusy(busy: boolean): void;
  toast(msg: string, opts?: ToastOptions): void;
}

export function createUi(): Ui {
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<style>${CSS}</style>
    <button title="Capture post" aria-label="Capture post">${ICON}</button>
    <div class="toast" role="status"></div>`;
  document.documentElement.appendChild(host);

  const button = root.querySelector("button")!;
  const toastEl = root.querySelector<HTMLElement>(".toast")!;
  let toastTimer: number | undefined;

  return {
    host,
    button,
    placeAt(rect) {
      // Pin to the top of the visible part of the post, left of the
      // overflow menu both sites put in the top-right corner.
      const top = Math.max(rect.top, 0) + 8;
      const left = Math.min(rect.right - 64 - 24, window.innerWidth - 32);
      button.style.top = `${top}px`;
      button.style.left = `${left}px`;
      button.classList.add("on");
    },
    hide() {
      button.classList.remove("on");
    },
    setVisible(visible) {
      host.style.display = visible ? "" : "none";
    },
    setBusy(busy) {
      button.disabled = busy;
    },
    toast(msg, { error = false, sticky = false } = {}) {
      toastEl.textContent = msg;
      toastEl.classList.toggle("err", error);
      toastEl.classList.add("on");
      clearTimeout(toastTimer);
      if (!sticky) {
        toastTimer = window.setTimeout(
          () => toastEl.classList.remove("on"),
          error ? 5000 : 2200,
        );
      }
    },
  };
}
