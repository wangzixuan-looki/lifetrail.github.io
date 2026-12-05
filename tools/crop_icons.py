from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
LOGOS = ROOT / "assets" / "logos"
MARKS = {"tsinghua_collegeai": ("affil_tsinghua", 0.18), "looki": ("affil_looki", 0.22)}
SIZE = 96


def crop(source, target, share):
    image = Image.open(LOGOS / f"{source}.png").convert("RGBA")
    mark = image.crop((0, 0, round(image.width * share), image.height))
    mark = mark.crop(mark.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    side = max(mark.size)
    canvas = Image.new("RGBA", (side, side))
    canvas.paste(mark, ((side - mark.width) // 2, (side - mark.height) // 2))
    canvas.resize((SIZE, SIZE), Image.LANCZOS).save(LOGOS / f"{target}.png")
    print(target, mark.size)


for source, (target, share) in MARKS.items():
    crop(source, target, share)
