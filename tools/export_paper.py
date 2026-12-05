# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow", "bibtexparser>=2.0.0b7", "pylatexenc"]
# ///
import argparse
import html
import importlib.util
import json
import re
import subprocess
import tempfile
from pathlib import Path

import bibtexparser
from PIL import Image
from pylatexenc.latex2text import LatexNodes2Text

ROOT = Path(__file__).resolve().parent.parent
STEP_NAMES = ["data", "figures", "references", "numbers"]
parser = argparse.ArgumentParser(description="Export tables, figures and references of the LifeTrail paper into the page.")
parser.add_argument("paper", type=Path, help="LaTeX source of the paper (the Overleaf checkout)")
parser.add_argument("sources", type=Path, help="figure sources directory that holds data_results.py")
parser.add_argument("steps", nargs="*", choices=STEP_NAMES, help="steps to run (default: all)")
ARGS = parser.parse_args()
PAPER = ARGS.paper.expanduser().resolve()
SOURCES = ARGS.sources.expanduser().resolve()
FIGURES = {
    "fig_construction": 2000,
    "fig_thinking_radar": 1200,
    "fig_corpus_stats": 2000,
    "fig_examples": 2000,
    "fig_scaling": 2000,
    "fig_typeheat": 2000,
}
MACROS = {r"\ourbenchmark": "LifeTrail", r"\ourdataset": "LifeAtlas", r"\ourhard": "LifeTrail-Hard"}
MARKS = {r"\cmark": "y", r"\pmark": "p", r"\xmark": "n"}
LATEX = LatexNodes2Text()


def tex(path):
    text = (PAPER / path).read_text()
    for macro, word in MACROS.items():
        text = text.replace(macro + "\\ ", word + " ").replace(macro, word)
    return text


def rows(block):
    body = re.sub(r"%.*", "", block)
    return [r.strip() for r in re.split(r"\\\\(?:\[[^\]]*\])?", body) if "&" in r or r"\multicolumn" in r]


def tabular(text, label):
    start = text.index(label)
    begin = text.index(r"\begin{tabular}", start)
    end = text.index(r"\end{tabular}", begin)
    return text[text.index(r"\midrule", begin):end]


def number(cell):
    found = re.search(r"-?\d+(?:\.\d+)?", cell)
    return float(found.group()) if found else None


def plain(cell):
    cell = re.sub(r"~?\\cite\{[^}]*\}", "", cell)
    cell = re.sub(r"\\textsuperscript\{[^}]*\}|\$\^\{?\\?[A-Za-z]+\}?\$", "", cell)
    return LATEX.latex_to_text(cell).strip()


def main_results():
    text = tex("tables/main_results.tex")
    family, method, out = None, None, []
    for row in rows(tabular(text, r"\label{tab:main_results}")):
        cells = [c.strip() for c in row.replace(r"\midrule", "").replace(r"\cmidrule(l){2-14}", "").split("&")]
        if len(cells) != 14:
            continue
        fam = re.search(r"\\textit\{(\w+)\}", cells[0])
        family = fam.group(1) if fam else family
        meth = re.search(r"\\multirow\{3\}\{\*\}\{(.*)\}\s*$", cells[1])
        method = plain(meth.group(1)) if meth else method
        cite = re.search(r"\\cite\{([^}]*)\}", cells[1])
        logo = re.search(r"\\mlogo\{(\w+)\}", cells[2]).group(1)
        values = [number(c) for c in cells[3:13]]
        out.append({
            "family": family, "method": method, "cite": cite.group(1) if cite else None,
            "answerer": plain(re.sub(r"\\mlogo\{\w+\}", "", cells[2])), "logo": logo,
            "groups": values[:9], "overall": values[9], "input_k": number(cells[13]),
            "best": [bool(re.search(r"\\best[qdl]\{", c)) for c in cells[3:13]],
            "delta": [1 if r"\incr" in c else -1 if r"\decr" in c else 0 for c in cells[3:12]],
        })
    return out


def effort_table():
    text = tex("tables/effort_hard100.tex")
    out = []
    for row in rows(tabular(text, r"\label{tab:effort_hard100}")):
        cells = [c.strip() for c in row.split("&")]
        name = cells[0]
        mark = "S" if r"\S" in name else "dagger" if r"\ddagger" in name else None
        settings = []
        for cell in cells[1:7]:
            settings.append({
                "acc": number(cell), "default": r"\underline" in cell,
                "best": r"\textbf" in cell or r"\best{" in cell, "top": r"\best{" in cell,
            })
        out.append({
            "model": plain(re.sub(r"\\mlogo\{\w+\}", "", name.split("$")[0])),
            "logo": re.search(r"\\mlogo\{(\w+)\}", name).group(1), "note": mark,
            "settings": settings, "gain": number(cells[7]), "cost": number(cells[8]),
        })
    return out


def comparison():
    text = tex("tables/benchmark_comparison.tex")
    out = []
    for row in rows(tabular(text, r"\label{tab:benchmark_comparison}")):
        group = re.search(r"\\textit\{([^}]*)\}\}", row)
        if r"\multicolumn{12}" in row and group:
            out.append({"group": group.group(1)})
            continue
        cells = [c.strip() for c in row.replace(r"\rowcolor{ltOurs}", "").split("&")]
        cite = re.search(r"\\cite\{([^}]*)\}", cells[0])
        out.append({
            "name": plain(cells[0]), "cite": cite.group(1) if cite else None,
            "ours": "(ours)" in cells[0], "own_reading": r"\dag" in cells[0],
            "source": plain(cells[1]), "span": plain(cells[2]), "truth": plain(cells[3]),
            "marks": [MARKS[re.search(r"\\[cpx]mark", c).group()] for c in cells[4:12]],
        })
    return out


def question_types():
    text = tex("sec/X_suppl.tex")
    out, capability = [], None
    for row in rows(tabular(text, r"\label{tab:supp_types}")):
        head = re.search(r"\\textbf\{(\w+)\}\}", row)
        if r"\multicolumn{4}" in row and head:
            capability = head.group(1)
            continue
        cells = [plain(c) for c in row.split("&")]
        out.append({"capability": capability, "type": cells[0], "label": cells[1], "packet": cells[2],
                    "task": cells[3], "n": int(cells[4])})
    return out


def figure_data():
    spec = importlib.util.spec_from_file_location("data_results", SOURCES / "data_results.py")
    data = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(data)
    board = [
        {"key": k, "name": n, "logo": p, "open": k in data.OPEN_WEIGHT,
         "default": dict(zip(("effort", "acc", "cost"), d)) if d else None,
         "highest": dict(zip(("effort", "acc", "cost"), h)) if h else None}
        for k, (n, p, d, h) in data.EVALUATED.items()
    ]
    return {"leaderboard": board, "construction_model": data.LEADERBOARD[data.CONSTRUCTION_MODEL][0],
            "main_n": data.MAIN_N}


def export_data():
    payload = {"main": main_results(), "effort": effort_table(), "comparison": comparison(),
               "types": question_types(), **figure_data()}
    target = ROOT / "js" / "data.js"
    target.write_text("window.LIFETRAIL = " + json.dumps(payload, ensure_ascii=False, indent=1) + ";\n")
    print(target.relative_to(ROOT), len(payload["main"]), "main rows,", len(payload["leaderboard"]), "models")


def export_figures():
    out = ROOT / "assets" / "figs"
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name, width in FIGURES.items():
            png = Path(tmp) / name
            subprocess.run(["pdftoppm", "-png", "-singlefile", "-scale-to-x", str(width), "-scale-to-y", "-1",
                            str(PAPER / "figs" / f"{name}.pdf"), str(png)], check=True)
            image = Image.open(f"{png}.png").convert("RGB")
            target = out / f"{name}.webp"
            image.save(target, "WEBP", quality=90, method=6)
            print(target.relative_to(ROOT), image.size, target.stat().st_size // 1024, "KB")


def authors(field):
    names = [LATEX.latex_to_text(a).strip() for a in re.split(r"\s+and\s+", field)]
    names = [" ".join(reversed([p.strip() for p in n.split(",")])) if "," in n else n for n in names]
    return ", ".join(names[:3]) + (", et al." if len(names) > 3 else "")


def reference(entry):
    f = {k: v.value for k, v in entry.fields_dict.items()}
    title = LATEX.latex_to_text(f["title"]).strip()
    venue = LATEX.latex_to_text(f.get("booktitle") or f.get("journal") or f.get("publisher") or "").strip()
    url = f.get("url") or (f"https://doi.org/{f['doi']}" if "doi" in f else None)
    head = f'<a href="{html.escape(url)}">{html.escape(title)}</a>' if url else html.escape(title)
    tail = f" <i>{html.escape(venue)}</i>," if venue else ""
    return f"{html.escape(authors(f['author']).rstrip('.'))}. {head}.{tail} {f.get('year', '')}."


def export_references():
    page = ROOT / "index.html"
    text = page.read_text()
    library = bibtexparser.parse_string((PAPER / "main.bib").read_text())
    entries = {e.key: e for e in library.entries}
    script = (ROOT / "js" / "data.js").read_text()
    data = json.loads(script[script.index("=") + 1:].strip().rstrip(";"))
    order = []
    for inline, table in re.findall(r'data-cite="([^"]+)"|data-cites="(\w+)"', text):
        keys = inline.split(",") if inline else [r["cite"] for r in data[table] if r.get("cite")]
        for key in keys:
            if key not in entries:
                raise KeyError(f"{key} is not in main.bib")
            if key not in order:
                order.append(key)
    number = {k: i + 1 for i, k in enumerate(order)}

    def fill(match):
        keys = match.group(2).split(",")
        links = ",".join(f'<a href="#ref-{k}">{number[k]}</a>' for k in keys)
        return f'{match.group(1)}{links}</sup>'

    text = re.sub(r'(<sup class="cite" data-cite="([^"]+)">).*?</sup>', fill, text)
    items = "\n".join(f'<li id="ref-{k}">{reference(entries[k])}</li>' for k in order)
    text = re.sub(r"(<!-- references:start -->).*?(<!-- references:end -->)",
                  lambda m: f'{m.group(1)}\n<ol class="refs">\n{items}\n</ol>\n{m.group(2)}', text, flags=re.S)
    page.write_text(text)
    print("index.html", len(order), "references")


def export_numbers():
    page = ROOT / "index.html"
    text = page.read_text()
    kinds = {"fig": "Figure", "tab": "Table"}
    labels, counts = {}, {}
    for key in re.findall(r'data-no="((fig|tab)-[\w-]+)"', text):
        kind = key[0].split("-")[0]
        counts[kind] = counts.get(kind, 0) + 1
        labels[key[0]] = f"{kinds[kind]} {counts[kind]}"
    text = re.sub(r'(<span class="no" data-no="([\w-]+)">).*?</span>', lambda m: f"{m.group(1)}{labels[m.group(2)]}.</span>", text)
    text = re.sub(r'(<a class="xref" href="#([\w-]+)">).*?</a>', lambda m: f"{m.group(1)}{labels[m.group(2)]}</a>", text)
    page.write_text(text)
    print("index.html", counts)


STEPS = {"data": export_data, "figures": export_figures, "references": export_references, "numbers": export_numbers}
for step in ARGS.steps or STEP_NAMES:
    STEPS[step]()
