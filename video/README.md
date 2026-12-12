# PackaSense pitch video

The standalone Remotion composition renders a 118-second 1920 × 1080 video at 30 fps. The final MP4 includes English narration, procedural sound effects and open captions. The source package includes the exact stills, prototype footage, font, audio mix and caption timings used for delivery.

## Render

Use Node.js 22 or later and FFmpeg. In this directory, run:

```sh
npm ci
npm run typecheck
npm run render
```

The render writes `output/PackaSense_2_Minute_Pitch.mp4`. Remotion can download its supported headless browser, or use an existing Chromium binary by setting `REMOTION_CHROME` to its path. Pass frame indices to render still previews, such as `npm run render -- 0 1800 3539`.

## Edit

- `src/index.tsx` contains the edit timeline and caption overlay. Individual shots are in `src/scenes.tsx`. The wireframes are illustrative models generated in `src/graphics.tsx`.
- `narration.json` holds the timed narration script. `scripts/audio.py` renders the audio and generates `captions.json` from the actual clip durations. The supplied mix was synthesized locally with Kokoro ONNX 0.6.1, the `am_michael` voice, and the [v1.0 INT8 model and voice assets](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0). For a new take, use a Python environment with `kokoro-onnx` and run `python scripts/audio.py --model /path/to/kokoro-v1.0.int8.onnx --voices /path/to/voices-v1.0.bin`. Running without arguments on macOS uses the installed Eddy voice. Both modes require FFmpeg.
- The studio artwork was generated for this film. The carrier and sensor plates can be rebuilt from the stills with `python scripts/explode-assets.py` and Pillow. See [IMAGE_PROMPTS.md](IMAGE_PROMPTS.md) for the image generation inputs.
- The supplied light pitch deck provided the mark, portraits, discarded packaging, dates and comparison imagery. `scripts/deck-assets.py` extracts the original crops with Poppler and Pillow. The repository provided additional photos and the Inter font.
- To recapture the software, use this directory inside the PackaSense repository with Playwright installed at the repository root and the development app running. Run `node video/scripts/capture.mjs http://localhost:4376` from the repository root. The finished clip uses local prototype footage and motion over still captures.

The 44% finding concerns consultation respondents who placed a lack of suitable alternatives among their top three barriers to phasing out plastics. The film labels the hardware, simulation, telemetry, comparison and pilot as concepts or planned work. [Earthna, The Circular Economy in Qatar, 2023](https://www.earthna.qa/sites/default/files/publications/attachments/2023-05/GC_Earthna_FourthPublication_Full-Report_InsidePages%20Eng.pdf#page=20)
