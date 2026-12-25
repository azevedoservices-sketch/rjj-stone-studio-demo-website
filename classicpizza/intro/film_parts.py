"""The opening film, ready to be put into a page. Used by the approved page and by version 2."""

import json
import os
import shutil

INTRO = os.path.dirname(os.path.abspath(__file__)) + "/"
FILMS = INTRO + "film/"


def read(path):
    with open(path, encoding="utf8") as file:
        return file.read()


def write(path, text):
    with open(path, "w", encoding="utf8") as file:
        file.write(text)


def replace_once(text, old, new):
    """Replaces a piece of text that must be there exactly once, so a changed page stops the build instead of breaking quietly."""
    assert text.count(old) == 1, (text.count(old), old[:80])
    return text.replace(old, new)


def film_list():
    """What the player needs to know about each film, with the real size of every file."""
    films = json.loads(read(INTRO + "films.json"))
    for shape, info in films.items():
        info["size"] = [os.path.getsize(f"{FILMS}intro-{shape}.{ext}") for ext in ("mp4", "webm")]
        info["calm"] = [os.path.getsize(f"{FILMS}intro-{shape}-calm.{ext}") for ext in ("mp4", "webm")]
    return json.dumps(films, separators=(",", ":"))


def copy_films(folder):
    for name in os.listdir(FILMS):
        shutil.copy2(FILMS + name, folder + name)


def add_film(page, storage_key, after):
    """Puts the film in front of a page. after: the text in the head that the download script follows.

    The download starts at the very top of the head, before the fonts and pictures that are inside the page."""
    player = read(INTRO + "intro.js")
    player = replace_once(player, "__REEL__;", read(INTRO + "reel.js"))
    player = replace_once(player, "__SOUND__;", read(INTRO + "sound.js"))
    player = replace_once(player, "__FILMS__", film_list())
    player = replace_once(player, "__STORAGE_KEY__", json.dumps(storage_key))
    page = replace_once(page, after, f"{after}<script>{read(INTRO + 'gate.js')}</script>")
    return replace_once(
        page,
        "</style></head><body>",
        f"</style>\n<style>{read(INTRO + 'intro.css')}</style></head><body>"
        f"{read(INTRO + 'intro.html').strip()}<script>{player}</script>",
    )
