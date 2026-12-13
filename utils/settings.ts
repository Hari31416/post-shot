export type OutputMode = "clipboard" | "both" | "file";

export const DEFAULT_MODE: OutputMode = "clipboard";
export const OUTPUT_MODES: { value: OutputMode; label: string }[] = [
  { value: "clipboard", label: "Clipboard only" },
  { value: "both", label: "Clipboard and file" },
  { value: "file", label: "File only" },
];

const KEY = "outputMode";

const isMode = (v: unknown): v is OutputMode =>
  OUTPUT_MODES.some((m) => m.value === v);

export async function getOutputMode(): Promise<OutputMode> {
  try {
    const stored = (await browser.storage.sync.get(KEY))[KEY];
    return isMode(stored) ? stored : DEFAULT_MODE;
  } catch (e) {
    console.warn("[post-shot] could not read settings", e);
    return DEFAULT_MODE;
  }
}

export async function setOutputMode(mode: OutputMode): Promise<void> {
  await browser.storage.sync.set({ [KEY]: mode });
}
