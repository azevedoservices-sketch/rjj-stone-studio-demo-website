"""Builds version 2 of the site into v2/site: index.html plus its pictures. Never touches the approved page."""

import base64
import glob
import io
import json
import os
import re
import shutil

from PIL import Image

V2 = os.path.dirname(os.path.abspath(__file__)) + "/"
ROOT = os.path.dirname(V2[:-1]) + "/"
PHOTOS = ROOT + "assets/"
FONTS = ROOT + "fonts/"
SITE = V2 + "site/"
MEDIA = SITE + "media/"

# The restaurant's own photos and the width each one is saved at
PHOTO_WIDTHS = {"p1": 1000, "p2": 820, "p3": 820, "p4": 820, "a": 720, "b": 720, "c": 1000, "d": 720, "e": 820}
FAVORITES = [
    ("p1", "Classic Pizza’s California pizza in the box"),
    ("p2", "Chicken Caesar salad with pita"),
    ("p4", "Chicken tenders with curly fries and a side salad"),
    ("p3", "Antipasto salad with rolled cold cuts and pita"),
]
SAUCES = ("tomato", "alfredo", "pesto", "bbq", "garlic")


def read(path):
    with open(path, encoding="utf8") as file:
        return file.read()


def data_url(data, kind):
    return f"data:{kind};base64,{base64.b64encode(data).decode()}"


def file_url(path, kind):
    with open(path, "rb") as file:
        return data_url(file.read(), kind)


def small_picture(image, quality):
    """A picture that lives inside the page itself, so it is there whatever the signal."""
    data = io.BytesIO()
    image.save(data, "WEBP", quality=quality, method=6)
    return data_url(data.getvalue(), "image/webp")


def save_photos():
    for name, width in PHOTO_WIDTHS.items():
        out = f"{MEDIA}{name}.webp"
        if not os.path.exists(out):
            photo = Image.open(f"{PHOTOS}{name}.jpg").convert("RGB")
            photo.thumbnail((width, width))
            photo.save(out, "WEBP", quality=80, method=6)


def save_homepage_pizza():
    """The homepage pizza, as a picture and as text in a script. 3D drawing may always use the second, wherever the page is shown."""
    for name in ("hero-tall", "hero-wide", "pull"):
        shutil.copy(f"{V2}art/{name}.webp", MEDIA)
        with open(f"{MEDIA}{name}.js", "w", encoding="utf8") as file:
            file.write(f'cpPicture("{name}.webp","{file_url(f"{V2}art/{name}.webp", "image/webp")}");\n')


def mini_pizzas():
    """The five sauces side by side."""
    sheet = Image.new("RGBA", (240 * len(SAUCES), 240))
    for i, sauce in enumerate(SAUCES):
        pizza = Image.open(f"{MEDIA}l_{sauce}_regular.webp").convert("RGBA")
        sheet.paste(pizza.resize((240, 240), Image.LANCZOS), (i * 240, 0))
    return small_picture(sheet, 58)


def mini_toppings():
    sheet = Image.open(MEDIA + "tops.webp").convert("RGBA")
    return small_picture(sheet.resize((sheet.width // 4, sheet.height // 4), Image.LANCZOS), 50)


def read_words(page):
    """The words of the site. Stops if a name is used twice, or if the two languages do not match."""

    def no_repeats(pairs):
        names = [name for name, _ in pairs]
        assert len(names) == len(set(names)), "used twice: %s" % {n for n in names if names.count(n) > 1}
        return dict(pairs)

    words = json.loads(read(V2 + "words.json"), object_pairs_hook=no_repeats)
    english, portuguese = words["en"], words["pt"]
    assert set(english) == set(portuguese), "only in one language: %s" % (set(english) ^ set(portuguese))
    assert set(english["cat"]) == set(portuguese["cat"]), "a menu category is missing in one language"
    for name in english:
        blanks = [sorted(re.findall(r"\{\d\}", json.dumps(language[name]))) for language in (english, portuguese)]
        assert blanks[0] == blanks[1], "the blanks to fill in differ between the languages: " + name
    missing = set(re.findall(r'data-t[ap]?="(\w+)"', page)) - set(english)
    assert not missing, "words missing: %s" % missing
    print(len(english), "labels, all unique, in both languages")
    return words


def compact(data):
    return json.dumps(data, ensure_ascii=False)


def build():
    os.makedirs(MEDIA, exist_ok=True)
    save_photos()
    save_homepage_pizza()
    page = read(V2 + "page.html")

    # Where the pizza lies in each filmed scene of "How it's made"
    quads = {scene: json.loads(read(f"{V2}render/out/track/{scene}.json")) for scene in ("pan", "oven", "box")}
    code = read(V2 + "app.js")
    for name, value in {
        "__MENU__": read(V2 + "art/menu.json"),
        "__WORDS__": compact(read_words(page)),
        "__QUADS__": compact(quads),
        "__PULL__;": read(V2 + "pull.js"),
        "__PARTS__": read(V2 + "art/parts.json"),
        "__LIVE__": "/*LIVE*/false",
    }.items():
        assert code.count(name) == 1, name
        code = code.replace(name, value)

    favorites = "".join(
        f'<li><img loading="lazy" fetchpriority="low" src="media/{name}.webp" alt="{text}"><div><b></b><span></span><button>+</button></div></li>'
        for name, text in FAVORITES
    )
    parts = {
        "css": read(V2 + "style.css"),
        "js": code,
        "favs": favorites,
        "mini": mini_pizzas(),
        "minitops": mini_toppings(),
        "f1": file_url(FONTS + "shrikhand-latin-400-normal.woff2", "font/woff2"),
        "f2": file_url(FONTS + "dm-sans-latin-wght-normal.woff2", "font/woff2"),
        "logo": file_url(PHOTOS + "logo.png", "image/png"),
        "fav": file_url(V2 + "icon/icon-96.png", "image/png"),
        "pizza": file_url(V2 + "art/hero-small.webp", "image/webp"),
    }
    for name, value in parts.items():
        page = page.replace("{{%s}}" % name, value)
    left = re.search(r"\{\{\w+\}\}|__[A-Z_]+__", page)
    assert not left, "not filled in: " + left.group()

    with open(SITE + "index.html", "w", encoding="utf8") as file:
        file.write(page)
    media = glob.glob(MEDIA + "*")
    print(len(page) // 1024, "KB page,", sum(map(os.path.getsize, media)) // 1024, "KB in", len(media), "pictures")


if __name__ == "__main__":
    build()
