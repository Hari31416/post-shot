import { resolve } from "node:path";
import { defineConfig } from "wxt";

export default defineConfig({
  modules: ["@wxt-dev/auto-icons"],
  autoIcons: { baseIconPath: resolve("assets/icon.svg") },
  manifest: {
    name: "Post Shot",
    description:
      "Capture a full-length screenshot of a single post on X or LinkedIn, even when it is taller than the window.",
    // debugger: Page.captureScreenshot with captureBeyondViewport.
    // clipboardWrite: copy the PNG after the async capture round-trip.
    // storage: remember the output setting.
    permissions: ["debugger", "clipboardWrite", "storage"],
    host_permissions: [
      "https://x.com/*",
      "https://twitter.com/*",
      "https://www.linkedin.com/*",
    ],
  },
});
