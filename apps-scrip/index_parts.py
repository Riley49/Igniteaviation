"""Run from repo root with PyMuPDF after updating construction PDFs."""
import json
import re
from pathlib import Path
import fitz

# Collect references, never infer quantities or expand shared suffixes.
code = re.compile(r'(?<![a-zA-Z0-9/-])(?:[A-Z]{1,7}(?:-[A-Z]{1,5})?-\d+[A-Z0-9]*|[A-Z]{1,6}\d+[A-Z0-9]*-[A-Z0-9]+|(?:AN|MS|NAS|K|MK|CR|DIN)\d+[A-Z0-9]*)(?:-[A-Z0-9]+)*(?:\.\d+)?(?![A-Z0-9-])')
step = re.compile(r'\bStep\s+(\d+[a-z]?)\s*:',re.I)


def references(text):
    ids = []
    for part in code.findall(text):
        if len(part) < 4 or part.startswith(("RV-", "RV12", "FIG-")):
            continue
        if part not in ids:
            ids.append(part)
    return ids


numbers = "zero one two three four five six seven eight nine ten eleven twelve".split()
prefix = re.compile(r'(?<![\w./-])([1-9]\d{0,2})\s*[X×]\s*$', re.I)
suffix = re.compile(r'^[ \t,]+([1-9]\d{0,2})\s*[X×](?![\w./-])', re.I)
written = re.compile(r'\b(' + '|'.join(numbers[1:]) + r')[ \t]+$', re.I)


def quantities(text):
    # Preserve individual callouts. Repeated labels may describe the same assembly.
    found = {}
    for match in code.finditer(text):
        part = match.group()
        before, after = text[:match.start()], text[match.end():]
        left = prefix.search(before)
        right = suffix.match(after)
        word = written.search(before)
        if left and right:
            continue
        if left:
            count = int(left[1])
        elif right:
            # A multiplier between two identifiers is ambiguous.
            tail = after[right.end():].split("\n")[0]
            if code.search(tail):
                continue
            count = int(right[1])
        elif word:
            count = numbers.index(word[1].lower())
        else:
            continue
        if part in references(text):
            found.setdefault(part, []).append(count)
    return found


def collect(page):
    steps = {}
    all_parts = []
    counts, step_counts = {}, {}
    for block in page.get_text("blocks"):
        text = block[4].replace("‑", "-").replace("–", "-")
        all_parts.extend(references(text))
        for part, values in quantities(text).items():
            counts.setdefault(part, []).extend(values)
        # Only assign a reference if it appears in the step's own text block.
        segments = step.split(text)
        for number, body in zip(segments[1::2], segments[2::2]):
            steps.setdefault(number, []).extend(references(body))
            for part, values in quantities(body).items():
                step_counts.setdefault(number, {}).setdefault(part, []).extend(values)
    return {"counts": counts, "stepCounts": step_counts, "parts": list(dict.fromkeys(all_parts)),
            "steps": {k: list(dict.fromkeys(v)) for k, v in steps.items()}}


index = {}
for path in sorted(Path("maunuals").glob("*.pdf")):
    if path.name[0].isdigit() or path.name == "Manual Section 5.pdf":
        with fitz.open(path) as doc:
            index[path.name] = [collect(page) for page in doc]
# Image-only sheets in the lighting section. Keep figure hardware with its step.
tip = "W-1222-L W-1222-R"
rib = "W-1204E-L W-1204E-R"
closeout = "W-1204D-L W-1204D-R"
mount = "LN-200-1"
lighting = index["40iS-U_12.pdf"]
for n, lines in {
    8: [tip, f"{tip} {rib} {closeout}", tip, "", "", f"{tip} {rib} {closeout}", rib, tip],
    9: [f"{tip} {mount}", "", tip, f"{tip} {mount} AN507-6R6 AN507-6R8 AN365-632A"],
    10: [tip, f"{tip} {closeout}", tip, "", f"{tip} {closeout}", f"{tip} LP4-3", tip, mount, f"{tip} {mount}"],
    12: [""] * 9,
}.items():
    lighting[n-1] = {"parts": list(dict.fromkeys(" ".join(lines).split())),
                     "steps": {str(i): line.split() for i, line in enumerate(lines, 1)}}

Path("page-parts.json").write_text(json.dumps(index, separators=(",", ":")))
