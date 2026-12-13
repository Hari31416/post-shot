export interface Clip {
  /** Page (document) coordinates in CSS pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Attribute the content script puts on the post being captured. */
export const TARGET_ATTR = "data-post-shot";

export type CaptureRequest = {
  type: "capture";
  clip: Clip;
  viewportWidth: number;
};
export type CaptureResponse =
  | { ok: true; base64: string }
  | { ok: false; error: string };
