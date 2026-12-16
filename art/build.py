"""Render the icon set in Blender, then export app-ready WebP files into src/art/.

    BPY_PYTHON=/path/to/venv/bin/python python3 art/build.py [names...]
    python3 art/build.py --export-only [names...]   # re-export existing renders

BPY_PYTHON is a Python that has Blender's `bpy` module installed (pip install bpy).
"""

import os
import subprocess
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, "..", "src", "art")
EXPORT = 256  # px: sharp at up to ~85 CSS px on a 3x screen


def main(names, render=True):
    if render:
        py = os.environ.get("BPY_PYTHON", sys.executable)
        subprocess.run([py, os.path.join(ROOT, "icons.py"), "--", *names], check=True)
    os.makedirs(OUT, exist_ok=True)
    renders = os.path.join(ROOT, "renders")
    for f in sorted(os.listdir(renders)):
        name, ext = os.path.splitext(f)
        if ext != ".png" or (names and name not in names):
            continue
        im = Image.open(os.path.join(renders, f)).convert("RGBA").resize((EXPORT, EXPORT), Image.LANCZOS)
        dest = os.path.join(OUT, f"{name.replace('_', '-')}.webp")
        im.save(dest, "WEBP", quality=90, method=6)
        print("exported", os.path.relpath(dest), os.path.getsize(dest), "bytes")


if __name__ == "__main__":
    # --export-only: skip Blender and just re-export the existing renders.
    args = [a for a in sys.argv[1:] if a != "--export-only"]
    main(args, render="--export-only" not in sys.argv)
