#!/usr/bin/env python3
"""Add a content hash (?v=) to every js/*.js reference in index.html and main.js.

Run it after you change anything in js/:  python tools/stamp-versions.py

Why: vercel.json caches js/ files for a year when the URL has ?v=. A new hash
means a new URL, so browsers fetch the new file straight away. If you forget to
run this, visitors who already have the old file keep it.
"""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILES = ["index.html", "main.js"]
REF = re.compile(r"""(['"])js/([\w-]+)\.js(?:\?v=[0-9a-f]*)?\1""")


def stamp(m):
    q, name = m.group(1), m.group(2)
    path = ROOT / "js" / f"{name}.js"
    if not path.exists():
        return m.group(0)
    ver = hashlib.sha1(path.read_bytes()).hexdigest()[:8]
    return f"{q}js/{name}.js?v={ver}{q}"


for f in FILES:
    p = ROOT / f
    with open(p, encoding="utf-8", newline="") as fh:
        old = fh.read()
    new = REF.sub(stamp, old)
    if new != old:
        with open(p, "w", encoding="utf-8", newline="") as fh:
            fh.write(new)
    for m in REF.finditer(new):
        print(f"{f}: {m.group(0)}")
