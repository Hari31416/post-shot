# Post Shot

Chrome extension that captures one social post as a single full-length PNG,
even when the post is taller than the window. Works on x.com and linkedin.com.

Move the pointer near the top of a post and click the small camera button,
or press `c` twice quickly while the pointer is over any part of a post.
The shortcut is ignored while you type in a text field.

## Output setting

Click the toolbar icon to choose what happens after a capture. The choice is
saved on change.

- Clipboard only (default)
- Clipboard and file
- File only

## Run

    pnpm install
    pnpm build          # unpacked extension in .output/chrome-mv3
    pnpm dev            # watch mode with a dev browser
    pnpm compile        # type check

Load `.output/chrome-mv3` from chrome://extensions (Developer mode, Load
unpacked). After a rebuild, click reload on the extension and refresh the tab.

## Package

    pnpm zip            # .output/post-shot-<version>-chrome.zip

The zip is what you upload to the Chrome Web Store. Bump `version` in
`package.json` first. Icons are generated from `assets/icon.svg` at build time.
The store listing needs its own screenshots (1280x800) and a justification for
the `debugger` permission.

## How it captures

The background worker attaches `chrome.debugger`, grows the emulated viewport
to the post's height, waits two frames, then calls `Page.captureScreenshot`
with `captureBeyondViewport`. Skipping the resize or the wait makes Chrome
repeat the top of the post down the image. Chrome shows a "started debugging
this browser" bar during the capture.

Site selectors live in `utils/sites.ts`. When a site redesigns, that file is
the only place that should need changes.

## License

MIT. See [LICENSE](LICENSE).
