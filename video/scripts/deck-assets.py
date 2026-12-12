"""Extract individual photographs and product artwork from the supplied light deck."""
import argparse
import subprocess
import tempfile
from pathlib import Path

from PIL import Image

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("deck", type=Path)
options = parser.parse_args()
output = Path(__file__).resolve().parents[1] / "public" / "stills"
# Coordinates use a 520 × 293 reference image of each individual page.
crops = {
    "logo": (1, (17, 7, 110, 26)),
    "waste": (2, (325, 92, 520, 273)),
    "dates": (5, (169, 123, 380, 276)),
    "baseline": (6, (15, 91, 171, 251)),
    "lighter": (6, (195, 96, 364, 250)),
    "ayham": (7, (230, 31, 316, 108)),
    "laith": (7, (230, 116, 316, 190)),
    "dwairy": (7, (230, 198, 316, 271)),
}
with tempfile.TemporaryDirectory() as temporary:
    prefix = Path(temporary) / "page"
    subprocess.run(["pdfimages", "-png", str(options.deck), str(prefix)], check=True)
    for name, (page, box) in crops.items():
        with Image.open(f"{prefix}-{page-1:03d}.png") as source:
            scale_x, scale_y = source.width / 520, source.height / 293
            x1, y1, x2, y2 = box
            crop = source.crop(tuple(map(round, (x1*scale_x, y1*scale_y, x2*scale_x, y2*scale_y))))
            if name == "logo":
                # Remove the light paper behind the deck's approved wordmark.
                logo = crop.convert("RGBA")
                corners = [(0,0), (logo.width-1,0), (1,logo.height-2)]
                paper = [max(logo.getpixel(pixel)[channel] for pixel in corners) for channel in range(3)]
                transparent = []
                for pixel in logo.getdata():
                    distance = max(max(base-value,0) for value,base in zip(pixel,paper))
                    alpha = min(1,max(0,(distance-12)/76))
                    ink = [max(0,min(255,round(base+(value-base)/max(alpha,.01)))) for value,base in zip(pixel,paper)]
                    transparent.append((*ink,round(alpha*255)))
                logo.putdata(transparent)
                logo.save(output / "logo.png")
            else:
                crop.convert("RGB").save(output / f"{name}.jpg", quality=97, subsampling=0)
