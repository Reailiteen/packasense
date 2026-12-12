"""Separate studio artwork into layered plates for the exploded views."""
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
STILLS = ROOT / "public" / "stills"
OUTLINES = {
    "juice": [
        [[(403,60),(412,51),(421,27),(433,16),(474,13),(483,26),(505,28),(516,16),(551,14),(562,27),(576,29),(588,16),(621,14),(634,24),(644,50),(653,52),(653,62),(639,68),(630,75),(592,76),(576,71),(550,73),(518,76),(503,72),(476,71),(434,76),(422,69),(407,68)]],
        [[(432,81),(478,81),(481,95),(475,104),(480,115),(489,139),(489,204),(481,213),(435,216),(423,206),(422,145),(431,113),(436,104),(431,97)],
         [(505,81),(547,81),(553,88),(553,99),(547,106),(555,124),(561,145),(560,201),(554,213),(507,217),(498,208),(494,198),(495,143),(508,104),(503,98)],
         [(579,81),(624,81),(626,92),(621,106),(633,139),(634,202),(625,214),(582,217),(569,208),(568,147),(578,114),(582,103),(577,96)]],
        [[(408,232),(423,222),(484,229),(505,216),(505,228),(554,231),(579,216),(579,227),(627,233),(645,226),(645,262),(627,281),(568,268),(552,282),(494,269),(472,281),(421,269),(409,276)]],
    ],
    "sensor": [
        [[(374,105),(374,79),(385,61),(408,49),(449,35),(604,12),(658,12),(681,21),(706,40),(725,63),(725,88),(721,101),(700,107),(700,119),(679,122),(678,110),(478,137),(477,150),(454,151),(454,138),(423,139),(401,130)]],
        [[(388,170),(406,159),(559,140),(676,130),(695,135),(722,168),(723,183),(708,194),(598,204),(590,213),(570,217),(561,210),(433,225),(413,223),(399,207),(389,187)]],
        [[(400,243),(561,218),(592,218),(621,229),(648,241),(651,222),(660,215),(697,211),(716,221),(721,245),(712,260),(658,261),(649,254),(614,259),(618,272),(420,296),(401,263)]],
    ],
}

metadata = {}
for name, layers in OUTLINES.items():
    src = Image.open(STILLS / (name + ".jpg")).convert("RGB")
    width, height = src.size
    factor = (width / 817, height / 460)
    masks = []
    metadata[name] = []
    for index, outlines in enumerate(layers):
        mask = Image.new("L", src.size)
        drawer = ImageDraw.Draw(mask)
        for outline in outlines:
            drawer.polygon([(round(x*factor[0]),round(y*factor[1])) for x,y in outline], fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(.9))
        masks.append(mask)
        layer = src.copy()
        layer.putalpha(mask)
        left, top, right, bottom = mask.getbbox()
        layer.crop((left,top,right,bottom)).save(STILLS / f"{name}-layer-{index}.webp", quality=95)
        metadata[name].append({"x":left/width,"y":top/height,"w":(right-left)/width,"h":(bottom-top)/height})
    background = src.copy()
    # The cycloramas are smooth. Interpolate them from the unobstructed
    # pixels on both sides of each row, through the removed part.
    horizontal = Image.new("RGB",src.size)
    pixels = horizontal.load()
    for y in range(height):
        l = src.getpixel((round(width*.39),y))
        r = src.getpixel((round(width*.95),y))
        for x in range(round(width*.43), round(width*.93)):
            ratio = (x/width-.39)/.56
            pixels[x,y] = tuple(round(a+(b-a)*ratio) for a,b in zip(l,r))
    for index, mask in enumerate(masks):
        padding = 25 if name == "sensor" and index == 0 else 7
        extended = mask.filter(ImageFilter.MaxFilter(padding))
        background.paste(horizontal,mask=extended.filter(ImageFilter.GaussianBlur(2)))
    background.save(STILLS / f"{name}-plate.jpg", quality=96, subsampling=0)
(ROOT / "exploded.json").write_text(json.dumps(metadata, indent=2) + "\n")
