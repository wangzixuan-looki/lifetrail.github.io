import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAPER = Path(sys.argv[1]).expanduser().resolve()
SOURCES = Path(sys.argv[2]).expanduser().resolve()
SKIP = {"script", "style", "ol", "pre", "svg"}


class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.depth, self.parts = 0, []

    def handle_starttag(self, tag, attrs):
        if tag in SKIP or dict(attrs).get("class") in {"cite", "no"}:
            self.depth += 1

    def handle_endtag(self, tag):
        if self.depth and (tag in SKIP or tag in {"sup", "span"}):
            self.depth -= 1

    def handle_data(self, data):
        if not self.depth:
            self.parts.append(data)


page = Text()
page.feed((ROOT / "index.html").read_text().split("<body>", 1)[1])
text = re.sub(r"\\\(.*?\\\)|\\\[.*?\\\]", " ", " ".join(page.parts), flags=re.S)
sources = "\n".join(p.read_text() for p in [*PAPER.glob("sec/*.tex"), *PAPER.glob("tables/*.tex"), SOURCES / "data_results.py"])
numbers = sorted({n.replace(",", "") for n in re.findall(r"(?<![\w.])\d[\d,]*(?:\.\d+)?", text)}, key=float)
missing = [n for n in numbers if not re.search(rf"(?<![\d.]){re.escape(n)}(?![\d])", sources.replace(",", ""))]
print(len(numbers), "numbers in page prose;", len(missing), "not found verbatim in the paper sources:")
for n in missing:
    where = re.search(rf".{{0,60}}(?<![\d.]){re.escape(n)}(?![\d]).{{0,40}}", text.replace(",", ""))
    print(f"  {n:>8}  …{where.group().strip() if where else ''}…")
