"""App icon, launch screen and store art, rendered in Blender and finished with Pillow.

    BPY_PYTHON=/path/to/venv/bin/python python3 art/store.py

1. Renders the hero tower (a big, detailed version of the tower icon) on a
   transparent background, with its soft shadow, using the same materials and
   lights as the icon set (icons.py).
2. Composes it onto the brand background and writes:
   - art/store/app-icon-1024.png        App Store icon (no transparency)
   - art/store/play-icon-512.png        Google Play icon
   - art/store/feature-graphic.png      Google Play feature graphic, 1024 x 500
   - art/store/splash-2732.png          launch screen source
   - resources/icon.png, resources/splash*.png    sources for `npx capacitor-assets`
   - public/icon-192.png, public/icon-512.png, public/apple-touch-icon.png
   - ios/.../AppIcon.appiconset and Splash.imageset images
   - android/.../mipmap-*/ic_launcher*.png (adaptive and legacy) and the
     notification icon, drawable-*/ic_stat_icon.png
"""

import math
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(ROOT, "..")
RENDERS = os.path.join(ROOT, "renders")
OUT = os.path.join(ROOT, "store")

VIOLET_TOP = "#9a6bff"
VIOLET_MID = "#5b2fd6"
VIOLET_DEEP = "#2a0f86"


# ---------------------------------------------------------------- Blender part


def render_hero():
    sys.path.insert(0, ROOT)
    import bpy
    import icons as I

    def scene(size, elevation=20):
        from mathutils import Vector

        sc = I.reset(samples=96)
        sc.render.resolution_x = sc.render.resolution_y = size
        # A little higher than the icons, to see the tops of the floors.
        cam = sc.camera
        e = math.radians(elevation)
        cam.location = (0, -20 * math.cos(e), 20 * math.sin(e))
        I.look_at(cam, Vector((0, 0, 0)))
        return sc

    def floors(with_flag=True):
        """The hero tower: four candy floors on a grass island, a letter tile and a flag on top."""
        colors = ["#2be0ae", "#ffd84d", "#ffab2e", "#ff5fa2"]
        lips = ["#13b585", "#e0b31f", "#e08a12", "#e0457f"]
        parts = []
        z = -0.75
        for i, c in enumerate(colors):
            w = 2.0 - i * 0.3
            d = 1.25 - i * 0.12
            h = 0.5
            f = I.box(f"f{i}", (w, d, h), I.candy(c, rough=0.22, coat=0.9), loc=(0, 0, z + h / 2), edge=0.1, segs=6)
            I.outline(f, 0.028)
            parts.append(f)
            # A darker lip under each floor, like the floors in the game.
            lip = I.box(f"l{i}", (w - 0.08, d - 0.08, 0.1), I.candy(lips[i], rough=0.3, coat=0.4), loc=(0, 0, z + 0.03), edge=0.04)
            parts.append(lip)
            # Windows on the front and on the right side.
            n = 4 - i if i < 3 else 1
            for k in range(n):
                x = (k - (n - 1) / 2) * (w / (n + 0.6))
                parts.append(I.box(f"w{i}{k}", (0.26, 0.06, 0.24), I.candy("#fff7ec", rough=0.2, coat=0.6, emit=0.15), loc=(x, -d / 2 - 0.01, z + h / 2 + 0.02), edge=0.04, segs=3))
            m = 2 if i < 3 else 1
            for k in range(m):
                y = (k - (m - 1) / 2) * (d / (m + 0.5))
                parts.append(I.box(f"s{i}{k}", (0.06, 0.24, 0.24), I.candy("#fff7ec", rough=0.2, coat=0.6, emit=0.15), loc=(w / 2 + 0.01, y, z + h / 2 + 0.02), edge=0.04, segs=3))
            z += h + 0.06
        # The crowning letter tile.
        tile = I.box("tile", (0.8, 0.8, 0.8), I.candy("#ffffff", rough=0.25, coat=0.8), loc=(0, 0, z + 0.4), edge=0.14, segs=8)
        I.outline(tile, 0.028)
        letter = I.text("W", "W", 0.84, 0.06, I.candy("#4a22c4", rough=0.3, coat=0.6))
        letter.location = (0, -0.42, z + 0.4)
        parts += [tile, letter]
        top = z + 0.8
        if with_flag:
            pole = I.cylinder("pole", 0.045, 1.0, I.silver(), loc=(0.16, 0.1, top + 0.5), edge=0)
            ball = I.sphere("ball", 0.09, I.gold(), loc=(0.16, 0.1, top + 1.02))
            flag = I.slab("flag", I.chaikin([(0, 0), (0.8, -0.2), (0, -0.46)], 1), 0.07, I.candy("#ff3d6e", rough=0.3, coat=0.7), edge=0.03, segs=3)
            flag.location = (0.19, 0.1, top + 0.96)
            parts += [pole, ball, flag]
        # Grass island with a darker earth side.
        grass = I.cylinder("grass", 1.7, 0.2, I.candy("#86dc3d", rough=0.35, coat=0.5), loc=(0, 0, -0.86), edge=0.08)
        earth = I.cylinder("earth", 1.62, 0.3, I.candy("#a05a2c", rough=0.6, coat=0.1), loc=(0, 0, -1.08), edge=0.1)
        I.outline(grass, 0.028)
        parts += [grass, earth]
        # Two round trees.
        for k, (x, y, r) in enumerate([(-1.22, -0.55, 0.3), (1.2, -0.75, 0.24)]):
            trunk = I.cylinder(f"trunk{k}", 0.06, 0.3, I.candy("#a05a2c", rough=0.6, coat=0.1), loc=(x, y, -0.62), edge=0.02)
            crown = I.sphere(f"tree{k}", r, I.candy("#2fbf5a", rough=0.3, coat=0.6), loc=(x, y, -0.47 + r))
            I.outline(crown, 0.02)
            parts += [trunk, crown]
        return parts

    os.makedirs(RENDERS, exist_ok=True)

    # The hero tower, alone: for the icon, splash and feature graphic.
    scene(1600)
    I._mats.clear()
    parts = floors()
    I.group(parts, rot=(0, 0, -28))
    # No shadow catcher: the long cast shadow ran off the frame and showed a hard edge.
    # compose() grounds the tower with a soft contact shadow instead.
    I.fit(margin=1.12)
    I.render(os.path.join(RENDERS, "hero.png"))
    print("rendered hero", flush=True)


# ---------------------------------------------------------------- Pillow part


def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(len(a)))


def background(w, h, cx=0.5, cy=0.42, rays=True):
    """The brand sky: a radial violet glow with soft sun rays."""
    from PIL import Image, ImageDraw, ImageFilter

    top, mid, deep = hexrgb(VIOLET_TOP), hexrgb(VIOLET_MID), hexrgb(VIOLET_DEEP)
    small = Image.new("RGB", (w // 4, h // 4))
    px = small.load()
    sw, sh = small.size
    r = math.hypot(max(cx, 1 - cx) * w, max(cy, 1 - cy) * h) / 4
    for y in range(sh):
        for x in range(sw):
            d = math.hypot(x - cx * sw, y - cy * sh) / r
            px[x, y] = lerp(top, mid, d / 0.55) if d < 0.55 else lerp(mid, deep, min(1, (d - 0.55) / 0.45))
    bg = small.resize((w, h), Image.BICUBIC).convert("RGBA")
    if rays:
        layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        dr = ImageDraw.Draw(layer)
        R = math.hypot(w, h)
        n = 16
        for i in range(n):
            a0 = 2 * math.pi * i / n
            a1 = a0 + math.pi / n
            pts = [(cx * w, cy * h), (cx * w + R * math.cos(a0), cy * h + R * math.sin(a0)), (cx * w + R * math.cos(a1), cy * h + R * math.sin(a1))]
            dr.polygon(pts, fill=(255, 255, 255, 16))
        # Fade the rays out toward the edges.
        mask = Image.new("L", (w, h), 0)
        md = ImageDraw.Draw(mask)
        rr = min(w, h) * 0.75
        md.ellipse((cx * w - rr, cy * h - rr, cx * w + rr, cy * h + rr), fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(min(w, h) * 0.18))
        layer.putalpha(Image.composite(layer.getchannel("A"), Image.new("L", (w, h), 0), mask))
        bg = Image.alpha_composite(bg, layer)
    return bg


def glow(w, h, cx, cy, radius, color="#ffe9a8", alpha=120):
    from PIL import Image, ImageDraw, ImageFilter

    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=(*hexrgb(color), alpha))
    return layer.filter(ImageFilter.GaussianBlur(radius * 0.45))


def sparkle(img, x, y, s, color=(255, 255, 255, 235)):
    """A four-point twinkle."""
    from PIL import ImageDraw

    d = ImageDraw.Draw(img)
    pts = []
    for i in range(8):
        a = math.pi / 4 * i - math.pi / 2
        r = s if i % 2 == 0 else s * 0.22
        pts.append((x + r * math.cos(a), y + r * math.sin(a)))
    d.polygon(pts, fill=color)


def place(canvas, sprite, cx, cy, height):
    """Paste a sprite scaled so its subject is `height` tall, centred on (cx, cy).
    A grounded sprite's padding (room for its shadow) is left out of the height."""
    from PIL import Image

    k = height / sprite.info.get("subject_h", sprite.height)
    sp = sprite.resize((max(1, round(sprite.width * k)), max(1, round(sprite.height * k))), Image.LANCZOS)
    canvas.alpha_composite(sp, (round(cx - sp.width / 2), round(cy - sp.height / 2)))


def trimmed(path):
    """A render cropped to its subject; the shadow catcher's faint noise is cleared first."""
    from PIL import Image

    im = Image.open(path).convert("RGBA")
    a = im.getchannel("A").point(lambda v: 0 if v < 14 else v)
    im.putalpha(a)
    return im.crop(a.getbbox())


def grounded(obj):
    """The hero on a soft contact shadow, padded evenly so it stays centred."""
    from PIL import Image, ImageDraw, ImageFilter

    w, h = obj.size
    pad = round(h * 0.07)
    out = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    shadow = Image.new("RGBA", out.size, (0, 0, 0, 0))
    cx, cy = pad + w * 0.5, pad + h * 0.985
    rx, ry = w * 0.45, h * 0.05
    ImageDraw.Draw(shadow).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(22, 6, 80, 150))
    out.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(h * 0.022)))
    out.alpha_composite(obj, (pad, pad))
    out.info["subject_h"] = h
    return out


def wordmark(text, size, fill="#ffffff", lip="#2a0f86"):
    """Text in Fredoka with a chunky drop lip, like the in-game logo."""
    from PIL import Image, ImageDraw, ImageFont

    font = ImageFont.truetype(os.path.join(ROOT, "fonts", "Fredoka-Bold.ttf"), size)
    box = font.getbbox(text)
    w, h = box[2] - box[0] + size // 2, box[3] - box[1] + size // 2
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    ox, oy = size // 4 - box[0], size // 4 - box[1]
    stroke = max(2, size // 14)
    d.text((ox, oy + size * 0.08), text, font=font, fill=lip, stroke_width=stroke, stroke_fill=lip)
    d.text((ox, oy), text, font=font, fill=fill, stroke_width=stroke, stroke_fill=lip)
    return im.crop(im.getchannel("A").getbbox())


def compose():
    from PIL import Image

    os.makedirs(OUT, exist_ok=True)
    hero = grounded(trimmed(os.path.join(RENDERS, "hero.png")))

    def icon(size, scale=0.78, rays=True):
        bg = background(size, size, cy=0.46, rays=rays)
        bg.alpha_composite(glow(size, size, size / 2, size * 0.44, size * 0.36))
        place(bg, hero, size / 2, size * 0.51, size * scale)
        for x, y, s in [(0.17, 0.2, 0.045), (0.84, 0.3, 0.032), (0.8, 0.12, 0.022), (0.13, 0.62, 0.025)]:
            sparkle(bg, size * x, size * y, size * s)
        return bg

    # App Store: 1024, square corners, no alpha (iOS rounds the corners itself).
    app = icon(1024)
    app.convert("RGB").save(os.path.join(OUT, "app-icon-1024.png"))
    app.convert("RGB").save(os.path.join(APP, "resources", "icon.png"))
    ios_icon = os.path.join(APP, "ios", "App", "App", "Assets.xcassets", "AppIcon.appiconset", "AppIcon-512@2x.png")
    if os.path.isdir(os.path.dirname(ios_icon)):
        app.convert("RGB").save(ios_icon)
    # Google Play: 512 with alpha allowed; Play masks it to a rounded square.
    app.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, "play-icon-512.png"))
    # Web: home-screen and install icons.
    for n in (192, 512):
        rounded(app.resize((n, n), Image.LANCZOS), 0.22).save(os.path.join(APP, "public", f"icon-{n}.png"))
    # Maskable: full bleed, the tower inside the central safe circle.
    icon(1024, scale=0.56).resize((512, 512), Image.LANCZOS).convert("RGB").save(os.path.join(APP, "public", "icon-maskable-512.png"))
    app.resize((180, 180), Image.LANCZOS).convert("RGB").save(os.path.join(APP, "public", "apple-touch-icon.png"))

    android(app)

    # Launch screen: the tower and the name on the brand sky.
    for name, dark in (("splash", False), ("splash-dark", True)):
        s = 2732
        bg = background(s, s, cy=0.45)
        bg.alpha_composite(glow(s, s, s / 2, s * 0.42, s * 0.2))
        place(bg, hero, s / 2, s * 0.44, s * 0.25)
        wm = wordmark("Word Tower", 190)
        bg.alpha_composite(wm, (round(s / 2 - wm.width / 2), round(s * 0.6)))
        bg.convert("RGB").save(os.path.join(APP, "resources", f"{name}.png"))
        if not dark:
            bg.convert("RGB").save(os.path.join(OUT, "splash-2732.png"))
    splash_native(Image.open(os.path.join(OUT, "splash-2732.png")))

    feature_graphic(hero)


def rounded(im, r):
    from PIL import Image, ImageDraw

    mask = Image.new("L", (im.width * 4, im.height * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, mask.width - 1, mask.height - 1), radius=round(mask.width * r), fill=255)
    out = im.convert("RGBA")
    out.putalpha(mask.resize(im.size, Image.LANCZOS))
    return out


def android(app):
    """Adaptive icon (a background layer and a foreground layer), legacy icons and the notification icon."""
    from PIL import Image, ImageDraw

    res = os.path.join(APP, "android", "app", "src", "main", "res")
    if not os.path.isdir(res):
        return
    hero = grounded(trimmed(os.path.join(RENDERS, "hero.png")))
    dens = {"ldpi": 0.75, "mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
    for d, k in dens.items():
        folder = os.path.join(res, f"mipmap-{d}")
        os.makedirs(folder, exist_ok=True)
        layer = round(108 * k)
        # Background: the sky. Foreground: the tower inside the 66 dp safe circle.
        bg = background(layer * 2, layer * 2, cy=0.46).resize((layer, layer), Image.LANCZOS)
        bg.save(os.path.join(folder, "ic_launcher_background.png"))
        fg = Image.new("RGBA", (layer * 2, layer * 2), (0, 0, 0, 0))
        fg.alpha_composite(glow(layer * 2, layer * 2, layer, layer * 0.92, layer * 0.5))
        place(fg, hero, layer, layer * 1.0, layer * 2 * 0.55)
        fg.resize((layer, layer), Image.LANCZOS).save(os.path.join(folder, "ic_launcher_foreground.png"))
        legacy = round(48 * k)
        small = app.resize((legacy, legacy), Image.LANCZOS)
        rounded(small, 0.2).save(os.path.join(folder, "ic_launcher.png"))
        circle = Image.new("L", (legacy * 4, legacy * 4), 0)
        ImageDraw.Draw(circle).ellipse((0, 0, legacy * 4 - 1, legacy * 4 - 1), fill=255)
        rnd = small.convert("RGBA")
        rnd.putalpha(circle.resize((legacy, legacy), Image.LANCZOS))
        rnd.save(os.path.join(folder, "ic_launcher_round.png"))
    xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
"""
    for f in ("ic_launcher.xml", "ic_launcher_round.xml"):
        with open(os.path.join(res, "mipmap-anydpi-v26", f), "w") as fh:
            fh.write(xml)
    with open(os.path.join(res, "values", "ic_launcher_background.xml"), "w") as fh:
        fh.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#5B2FD6</color>\n</resources>\n')
    # Notification icon: a white tower silhouette (Android tints it).
    for d, k in dens.items():
        if d == "ldpi":
            continue
        n = round(24 * k)
        im = Image.new("RGBA", (n * 8, n * 8), (0, 0, 0, 0))
        dr = ImageDraw.Draw(im)
        u = n * 8 / 24
        white = (255, 255, 255, 255)
        for i, (w, y) in enumerate([(18, 19), (14, 14.5), (10, 10), (6, 5.5)]):
            dr.rounded_rectangle((12 * u - w / 2 * u, y * u - 2 * u, 12 * u + w / 2 * u, y * u + 2 * u), radius=1.2 * u, fill=white)
        dr.rectangle((12.4 * u, 0.6 * u, 13 * u, 4 * u), fill=white)
        dr.polygon([(13 * u, 0.6 * u), (17 * u, 1.6 * u), (13 * u, 2.6 * u)], fill=white)
        folder = os.path.join(res, f"drawable-{d}")
        os.makedirs(folder, exist_ok=True)
        im.resize((n, n), Image.LANCZOS).save(os.path.join(folder, "ic_stat_icon.png"))


def splash_native(src):
    """The launch screen at every size the native projects ship."""
    from PIL import Image

    res = os.path.join(APP, "android", "app", "src", "main", "res")
    if os.path.isdir(res):
        for folder in sorted(os.listdir(res)):
            path = os.path.join(res, folder, "splash.png")
            if folder.startswith("drawable") and os.path.exists(path):
                w, h = Image.open(path).size
                cover(src, w, h).save(path)
    ios = os.path.join(APP, "ios", "App", "App", "Assets.xcassets", "Splash.imageset")
    if os.path.isdir(ios):
        for f in os.listdir(ios):
            if f.endswith(".png"):
                w, h = Image.open(os.path.join(ios, f)).size
                cover(src, w, h).save(os.path.join(ios, f))


def cover(src, w, h):
    """Scale and centre-crop the square splash to fill w x h."""
    from PIL import Image

    k = max(w / src.width, h / src.height)
    im = src.resize((round(src.width * k), round(src.height * k)), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h)).convert("RGB")


def feature_graphic(hero):
    """Google Play's 1024 x 500 banner: the name, a line, the tower, and some loot."""
    from PIL import Image

    W, H = 1024, 500
    bg = background(W, H, cx=0.72, cy=0.5)
    bg.alpha_composite(glow(W, H, W * 0.72, H * 0.48, 230))
    place(bg, hero, W * 0.72, H * 0.5, 410)
    art = os.path.join(APP, "src", "art")
    for name, x, y, h, rot in [("coin", 0.9, 0.2, 74, -14), ("star", 0.53, 0.16, 62, 12), ("trophy", 0.545, 0.83, 66, -8)]:
        sp = Image.open(os.path.join(art, f"{name}.webp")).convert("RGBA").rotate(rot, resample=Image.BICUBIC, expand=True)
        sp = sp.crop(sp.getchannel("A").getbbox())
        place(bg, sp, W * x, H * y, h)
    # Brix, the builder, waving from beside the tower (the full-size render when there is one).
    brix = os.path.join(RENDERS, "buddy.png")
    sp = Image.open(brix if os.path.exists(brix) else os.path.join(art, "buddy.webp")).convert("RGBA")
    sp = grounded(sp.crop(sp.getchannel("A").getbbox()))
    place(bg, sp, W * 0.89, H * 0.77, 132)
    wm1 = wordmark("Word", 118)
    wm2 = wordmark("Tower", 118, fill="#ffd84d")
    bg.alpha_composite(wm1, (64, 92))
    bg.alpha_composite(wm2, (64, 92 + wm1.height + 6))
    line = wordmark("Climb the daily word tower", 34, lip="#3b1aa3")
    bg.alpha_composite(line, (68, 92 + wm1.height + wm2.height + 34))
    for x, y, s in [(0.42, 0.12, 12), (0.6, 0.9, 9), (0.97, 0.45, 10), (0.38, 0.86, 8)]:
        sparkle(bg, W * x, H * y, s)
    bg.convert("RGB").save(os.path.join(OUT, "feature-graphic.png"))


if __name__ == "__main__":
    if "--render" in sys.argv:
        render_hero()
    else:
        if "--compose-only" not in sys.argv:
            py = os.environ.get("BPY_PYTHON", sys.executable)
            subprocess.run([py, os.path.abspath(__file__), "--render"], check=True)
        compose()
        print("wrote", OUT)
