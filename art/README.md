# Art

The game's icons are 3D renders made in Blender, from code. Nothing is drawn by hand,
so the whole set can be re-rendered in one consistent style whenever a shape, colour
or light changes.

| File | What it is |
| --- | --- |
| `icons.py` | Every icon, modelled in Blender's Python API (`bpy`): shapes, materials, lights, camera. |
| `build.py` | Renders with `icons.py`, then exports 256 px WebP files into `src/art/`. |
| `fonts/Fredoka-Bold.ttf` | The font on coins and badges (SIL Open Font License, see `fonts/OFL.txt`). |
| `renders/` | Full-size 512 px PNG renders (ignored by git; rebuilt by `build.py`). |

## Re-rendering

You need Python 3.13 with Blender's Python module, plus Pillow:

```sh
uv venv --python 3.13 ~/bpy-env
uv pip install --python ~/bpy-env/bin/python bpy==5.3.1
pip install pillow

BPY_PYTHON=~/bpy-env/bin/python python3 art/build.py            # everything (about a minute)
BPY_PYTHON=~/bpy-env/bin/python python3 art/build.py coin star  # just these
```

Icon names use underscores in `icons.py` (`chest_epic`) and hyphens in the app
(`src/art/chest-epic.webp`, `<Icon name="chest-epic" />`). After adding an icon, add
its name to `ArtName` in `src/art/index.ts`.

## The style

- **Candy plastic**: saturated colour, a clear coat, soft bevels on every edge.
- **Gold** is metallic; faces that should read bright are tilted toward the camera so
  they catch the warm band in the sky (see `world()`), not the violet floor.
- **A dark outline** (an inverted hull in the app's ink colour) so icons read at 20 px.
- **One light rig** for everything: a big soft key from the top left, a cool fill, a
  bright rim from behind and a pink bounce from below.
- Transparent background, framed automatically (`fit()`), rendered with Cycles.

## App icon, launch screen and store art

`store.py` renders a big hero version of the tower (with a soft shadow), then finishes
it with Pillow on the brand background:

```sh
BPY_PYTHON=~/bpy-env/bin/python python3 art/store.py   # about 3 minutes
python3 art/store.py --compose-only                    # reuse the last render
```

It writes `art/store/` (App Store icon, Play icon, Play feature graphic, splash) and
copies the icons and launch screens into `public/`, `resources/`, `ios/` and `android/`.
