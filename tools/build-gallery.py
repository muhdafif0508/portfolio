#!/usr/bin/env python3
"""Turn your photos into web-ready images for the portfolio.

1. Put photos in  photos/<entry-id>/  (jpg, jpeg, png or webp, any size).
   Entry ids are listed when you run this script, and in README.md.
2. Run:  python tools/build-gallery.py
3. Reload the site.

Photos are shown in file-name order, so start names with 01-, 02-, ...

Captions: each folder gets a captions.txt the first time you run this, filled
in from the file names. Edit it to write the exact caption (capitals, dots,
dashes all fine). One line per photo:
  01-award-ceremony.jpg = Award ceremony: 1st runner-up in B2B | focus 50% 60%
"| focus x% y%" is optional: it picks which part of the photo stays visible
when a tile crops it (0% 0% = top left, 50% 100% = bottom centre). You can
also write "| focus top" or "| focus bottom".
"| node <id>" is optional too, for lab photos: it links the photo to a node of
that lab's topology diagram (ids are in diagram.nodes in main.js), so clicking
the node opens the photo. Options can come in any order:
  01-rack.jpg = Cisco router and switch rack | node r1 | focus 50% 40%
Photos missing from captions.txt
get a caption from their file name (camera names like IMG_1234.jpg get none).

Output: images/gallery/<entry-id>-<n>.webp (max 1600px, opened in the viewer),
<entry-id>-<n>-s.webp (small copy for the page tiles) and images/gallery.js,
which the site reads. Image links carry a ?v= content hash, so a replaced photo
shows up straight away instead of the browser's old copy. Re-running rebuilds everything,
so deleting or reordering photos in photos/ is all you need to do.
Needs Pillow:  pip install pillow
"""
import hashlib
import json
import re
import sys
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow is missing. Install it with:  pip install pillow")

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "photos"
OUT = ROOT / "images" / "gallery"
MANIFEST = ROOT / "images" / "gallery.js"
EXTS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_EDGE = 1600
QUALITY = 80
THUMB_SHORT = 480      # short edge of the tile copies
THUMB_QUALITY = 74
FOCUS_WORDS = {"top": "50% 0%", "bottom": "50% 100%", "center": "50% 50%", "centre": "50% 50%"}


def known_ids():
    """Photo entry ids in main.js: labs, projects and journey hops.
    (Topology and diagram node ids are skipped: they aren't followed by group/title or a line end.)"""
    js = (ROOT / "main.js").read_text(encoding="utf-8")
    return re.findall(r"\bid: '([a-z0-9-]+)',(?=[ \t]*(?:group|title):|[ \t]*\r?$)", js, re.M)


def diagram_nodes():
    """{entry id: [node ids]} for every entry in main.js that has a topology diagram."""
    js = (ROOT / "main.js").read_text(encoding="utf-8")
    out = {}
    for m in re.finditer(r"\bid: '([a-z0-9-]+)',[ \t]*\r?$", js, re.M):
        nxt = js.find("\n    }", m.end())               # end of this entry object
        block = js[m.end(): nxt if nxt > 0 else len(js)]
        nm = re.search(r"nodes: \[(.*?)\n\s*\]", block, re.S)
        if nm:
            out[m.group(1)] = re.findall(r"\{ id: '([a-z0-9-]+)'", nm.group(1))
    return out


def busted(path):
    """Site URL for an output file, with a short content hash so browsers re-fetch it when the photo changes."""
    return f"images/gallery/{path.name}?v=" + hashlib.sha1(path.read_bytes()).hexdigest()[:8]


def caption_from(stem):
    words = re.sub(r"^\d+[\s._-]*", "", stem)          # drop the 01- ordering prefix
    if re.fullmatch(r"(?i)(img|dsc|dscn|pxl|photo|image|screenshot|whatsapp image|wa)?[\s_-]*[\d\s_.-]*(at)?[\d\s_.-]*", words):
        return ""                                     # camera / phone default names
    return re.sub(r"[_-]+", " ", words).strip()


def read_captions(folder, files):
    """captions.txt -> {file name: (caption, focus, node)}. Writes a starter file if there is none."""
    path = folder / "captions.txt"
    if not path.exists():
        lines = ["# One line per photo:  file name = caption  | focus x% y%  | node <id>   (both optional)",
                 "# Lines starting with # are ignored. Re-run tools/build-gallery.py after editing.", ""]
        lines += [f"{f.name} = {caption_from(f.stem)}" for f in files]
        path.write_text("\n".join(lines) + "\n", encoding="utf-8")
        print(f"  wrote {path.relative_to(ROOT)} (edit it to fix captions)")
    out = {}
    for n, raw in enumerate(path.read_text(encoding="utf-8-sig").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        if "=" not in line:
            print(f"  ! {path.relative_to(ROOT)} line {n}: no '=', skipped")
            continue
        name, rest = (x.strip() for x in line.split("=", 1))
        parts = [x.strip() for x in rest.split("|")]
        cap, focus, node = parts[0], "", ""
        for opt in parts[1:]:
            m = re.fullmatch(r"(?i)(focus|node)\s+(.+)", opt)
            if not m:
                print(f"  ! {path.relative_to(ROOT)} line {n}: unknown option '| {opt}', ignored")
                continue
            key, want = m.group(1).lower(), m.group(2).strip().lower()
            if key == "focus":
                if want in FOCUS_WORDS:
                    focus = FOCUS_WORDS[want]
                elif re.fullmatch(r"\d{1,3}% \d{1,3}%", want):
                    focus = want
                else:
                    print(f"  ! {path.relative_to(ROOT)} line {n}: focus should look like 50% 70%, ignored")
            else:
                node = want
        out[name] = (cap, focus, node)
    return out


def main():
    ids = known_ids()
    nodes = diagram_nodes()
    SRC.mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    gallery, made = {}, set()

    for folder in sorted(p for p in SRC.iterdir() if p.is_dir()):
        entry = folder.name
        if entry not in ids:
            print(f"  ! photos/{entry}/ doesn't match any entry id, skipped. Valid ids:\n    " + ", ".join(ids))
            continue
        files = sorted(f for f in folder.iterdir() if f.suffix.lower() in EXTS)
        if not files:
            continue
        caps = read_captions(folder, files)
        items = []
        for n, f in enumerate(files, 1):
            try:
                im = ImageOps.exif_transpose(Image.open(f))   # respect phone rotation
            except Exception as e:
                print(f"  ! could not read {f.relative_to(ROOT)}: {e}")
                continue
            keep_alpha = im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info)
            im = im.convert("RGBA" if keep_alpha else "RGB")
            im.thumbnail((MAX_EDGE, MAX_EDGE), Image.LANCZOS)
            out = OUT / f"{entry}-{n}.webp"
            im.save(out, "WEBP", quality=QUALITY, method=6)
            made.add(out.name)
            cap, focus, node = caps.get(f.name, (caption_from(f.stem), "", ""))
            item = {"src": busted(out), "w": im.width, "h": im.height, "cap": cap}
            if focus:
                item["pos"] = focus
            if node:
                if entry not in nodes:
                    print(f"  ! {f.relative_to(ROOT)}: '| node {node}' ignored, {entry} has no topology diagram")
                elif node not in nodes[entry]:
                    print(f"  ! {f.relative_to(ROOT)}: node '{node}' isn't in {entry}'s diagram. Nodes: " + ", ".join(nodes[entry]))
                else:
                    item["node"] = node
            # small copy for the page tiles; the full one only loads in the viewer
            short = min(im.width, im.height)
            if short > THUMB_SHORT * 1.25:
                k = THUMB_SHORT / short
                th = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
                tout = OUT / f"{entry}-{n}-s.webp"
                th.save(tout, "WEBP", quality=THUMB_QUALITY, method=6)
                made.add(tout.name)
                item.update(thumb=busted(tout), tw=th.width)
            items.append(item)
            print(f"  {f.relative_to(ROOT)}  ->  {out.relative_to(ROOT)}  ({im.width}x{im.height}, {out.stat().st_size // 1024} KB)"
                  + (f" + tile {item['tw']}px" if "thumb" in item else ""))
        if items:
            gallery[entry] = items

    # remove output from photos that were deleted or renamed
    for old in OUT.glob("*.webp"):
        if old.name not in made:
            old.unlink()

    MANIFEST.write_text(
        "/* Generated by tools/build-gallery.py from the photos/ folder. Don't edit by hand: re-run the script. */\n"
        "window.GALLERY = " + json.dumps(gallery, indent=2) + ";\n",
        encoding="utf-8",
    )
    # point index.html at this exact manifest, so a cached old gallery.js can't hide new photos
    page = ROOT / "index.html"
    with open(page, encoding="utf-8", newline="") as f:   # newline="" keeps the file's own line endings
        html = f.read()
    ver = hashlib.sha1(MANIFEST.read_bytes()).hexdigest()[:8]
    new_html = re.sub(r'src="images/gallery\.js(\?v=[0-9a-f]*)?"', f'src="images/gallery.js?v={ver}"', html)
    if new_html != html:
        with open(page, "w", encoding="utf-8", newline="") as f:
            f.write(new_html)
    total = sum(len(v) for v in gallery.values())
    print(f"\nDone: {total} photo(s) for {len(gallery)} entr{'y' if len(gallery) == 1 else 'ies'}. Wrote images/gallery.js")
    if not gallery:
        print("No photos yet. Make a folder like photos/fyp/ and put pictures in it. Entry ids:\n  " + ", ".join(ids))


if __name__ == "__main__":
    main()
