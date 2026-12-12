"""Create a local narration mix and frame-accurate caption data."""
import argparse
import array
import json
import math
import random
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RATE = 48000
DURATION = 118

def ffmpeg(*args, capture=False):
    return subprocess.run(
        ["ffmpeg", "-v", "error", "-y", *map(str, args)],
        check=True, stdout=subprocess.PIPE if capture else None,
    ).stdout

def pcm(path, filters):
    raw = ffmpeg("-i", path, "-af", filters, "-ar", RATE, "-ac", 1,
                 "-f", "s16le", "-", capture=True)
    data = array.array("h")
    data.frombytes(raw)
    return data

def wav(path, data, rate=RATE):
    with wave.open(str(path), "wb") as handle:
        handle.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        handle.writeframes(data.tobytes())

def synthesize(cue, index, options, temp, engine):
    spoken = cue.replace("PackaSense", "Pack-a-Sense")
    if engine:
        sample, rate = engine.create(spoken, voice=options.voice or "am_michael",
                                     speed=1.02, lang="en-us")
        path = temp / f"{index}.wav"
        wav(path, array.array("h", (round(max(-1, min(1, float(x))) * 32766) for x in sample)), rate)
    else:
        path = temp / f"{index}.aiff"
        subprocess.run(["say", "-v", options.voice or "Eddy (English (US))",
                        "-r", "167", "-o", str(path), spoken], check=True)
    return path

def add_effects(mix):
    randomizer = random.Random(54)
    # Time, length, gain and pitch. A zero pitch is filtered paper friction.
    effects = [
        (0.35,.76,.045,0), (3.8,.47,.035,0), (6.9,.38,.028,0),
        (12.15,.60,.033,0), (15.16,.15,.028,144),
        (24.35,.62,.040,0), (28.2,.26,.021,380), (31.15,.15,.025,490),
        (39.1,.55,.044,0), (40.5,.24,.036,204), (42.7,.24,.027,176),
        (46.16,.18,.046,465), (48.6,.18,.020,590), (51.0,.18,.019,490),
        (53.17,.45,.029,0), (56.9,.18,.019,392), (59.1,.23,.022,228),
        (62.2,.14,.021,596), (67.18,.18,.018,452), (71.0,.13,.020,530),
        (73.2,.46,.034,0), (76,.43,.036,0), (80.1,.15,.020,406),
        (86.3,.16,.025,490), (89.1,.45,.035,0), (93.5,.50,.034,0),
        (97.7,.42,.030,0), (106.9,.42,.029,0), (109.6,.19,.031,211),
        (112.9,.23,.027,170), (116.24,.78,.060,234)
    ]
    for when, duration, gain, pitch in effects:
        previous = 0
        for i in range(round(duration * RATE)):
            t = i / RATE
            previous = previous * .82 + randomizer.uniform(-.18,.18)
            envelope = min(t / .023, 1) * (1 - t / duration) ** 2
            tone = math.sin(t * pitch * math.tau * (1 - t*.17)) * .48 if pitch else 0
            signal = round((previous + tone) * gain * envelope * 32768)
            mix[round(when * RATE) + i] += signal

def render(options):
    scenes = json.loads((ROOT / "narration.json").read_text())
    engine = None
    if options.model and options.voices:
        from kokoro_onnx import Kokoro
        engine = Kokoro(options.model, options.voices)
    master = array.array("i", [0]) * (RATE * DURATION)
    captions = []
    # Trim each edge separately so quiet pauses inside a sentence are preserved.
    trim_edge = "silenceremove=start_periods=1:start_duration=0.012:start_threshold=-53dB"
    cleanup = f"{trim_edge},areverse,{trim_edge},areverse,highpass=f=65"
    with tempfile.TemporaryDirectory() as scratch:
        temp = Path(scratch)
        for scene in scenes:
            lines = scene["cues"]
            clips = [pcm(synthesize(line, i, options, temp, engine), cleanup)
                     for i, line in enumerate(lines)]
            intro = .30 if scene["start"] == 0 else .36
            gap = .25
            available = scene["end"] - scene["start"] - intro - .43 - gap*(len(lines)-1)
            ratio = sum(map(len, clips)) / RATE / available
            if ratio > 1:
                for i, clip in enumerate(clips):
                    file = temp / "stretch.wav"
                    wav(file, clip)
                    clips[i] = pcm(file, f"atempo={ratio + .012:.4f}")
            elif ratio < .83:
                # Space important clauses in the longer technical scenes.
                gap += min(.45, (available * (1-ratio)) / (len(lines) + 1))
            cursor = round((scene["start"] + intro) * RATE)
            scene_start = cursor
            for i, (clip, line) in enumerate(zip(clips, lines)):
                start = round(cursor * 1000 / RATE)
                for offset, value in enumerate(clip):
                    master[cursor+offset] += value
                cursor += len(clip)
                captions.append({"text": line, "startMs": start,
                                 "endMs": min(round(cursor * 1000 / RATE) + 110, scene["end"]*1000),
                                 "timestampMs": start, "confidence": None})
                if i < len(lines)-1:
                    cursor += round(gap * RATE)
            if cursor > scene["end"] * RATE:
                sys.exit(f"Narration overruns scene at {scene['start']}s")
            print(f"Scene {scene['start']:>3}s: {(cursor-scene_start)/RATE:5.2f}s with pauses, tempo {max(1,ratio):.3f}", flush=True)
        add_effects(master)
        peak = max(map(abs, master))
        gain = min(1, 31000 / peak)
        wav(temp / "mix.wav", array.array("h", (round(x * gain) for x in master)))
        ffmpeg("-i", temp / "mix.wav", "-af",
               "acompressor=threshold=-17dB:ratio=2.2:attack=10:release=110:makeup=1.5,loudnorm=I=-16:LRA=8:TP=-1.8",
               "-ar", RATE, "-ac", 2, "-c:a", "aac", "-b:a", "192k", ROOT / "public" / "mix.m4a")
    (ROOT / "captions.json").write_text(json.dumps(captions, indent=2) + "\n")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model")
    parser.add_argument("--voices")
    parser.add_argument("--voice")
    render(parser.parse_args())
