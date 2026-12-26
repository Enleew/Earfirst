# Earfirst

English · [简体中文](README.md)

Practice listening to English when Chinese subtitles are baked into the picture.
Cover just the translation, listen once, then hold the backquote key to check what you heard.

## Try it in Chrome

1. Unzip the project. Open `chrome://extensions` and enable Developer mode.
2. Choose **Load unpacked** and select the **extension** folder containing manifest.json.
3. Open a video, then click Earfirst in the Extensions menu and choose **Turn on**.
4. Adjust **Distance from bottom** until the strip covers the Chinese line. Increase this value to move up. Reduce **Height** if it covers English too. Choose **Blur** for a frosted mask. Hold **Shift** on the page and drag the mask or any corner. Release Shift for normal playback controls. Shrink a full-width mask before moving sideways. Native video fullscreen uses a solid cutout, so adjust before entering it.
5. Close the popup and click the page. Hold **Backquote** (the key below Esc on a US keyboard) to peek. Release to resume practice.
6. Reopen Earfirst to switch it off. After a full page reload, turn it on again. Each site keeps its own dimensions.

## How it works

The popup injects mask.js into the active tab on demand. The script finds the largest visible video by onscreen area, estimates the picture bounds and positions a click-through black strip. A timer follows player changes. In native video fullscreen it clips the same rectangle out of the video, revealing the backdrop.

The extension uses activeTab, scripting and local storage. It saves the site origin and mask position, size and blur preference locally. No account, network requests, audio capture, screenshots or external dependencies are required.

## Limits

This is a manual mask. It covers picture details under the text too. It cannot distinguish languages on a shared line or follow moving text. Players inside iframes or shadow roots, picture-in-picture and overlays drawn separately above the video may not work. Native fullscreen clipping can also hide controls in the covered area. Test on your preferred player before relying on it.

## Development

There is no build step. After editing the extension, reload it in Chrome and refresh the video page.

Run the smoke test with Python 3 and Playwright in a virtual environment.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/smoke.py
```

The test uses a synthetic video and the real popup and mask scripts with simulated Chrome messaging, injection and storage. For a manual integration check, turn on the mask on a regular video page, change the width, reload the page and verify that turning it back on restores the width. Confirm a second site gets independent settings.
