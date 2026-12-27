"""Puts the opening film in front of version 2 and makes the two finished sites.

v2/dist    the private preview: asks search engines to stay away
v2/launch  the live site, for the restaurant's own address. SITE=https://... changes that address
"""

import json
import os
import shutil
import sys

V2 = os.path.dirname(os.path.abspath(__file__)) + "/"
sys.path.insert(0, V2 + "../intro")
from film_parts import add_film, copy_films, read, replace_once, write  # noqa: E402

PREVIEW = V2 + "dist/"
LIVE = V2 + "launch/"
ADDRESS = os.environ.get("SITE", "https://classicpizza1.com").rstrip("/")
ORDERING = "https://order.foodtecsolutions.com/ordering/classicpizza1"

OPENING_HOURS = [
    ("Sunday", "11:00", "22:00"),
    (["Monday", "Tuesday", "Wednesday", "Thursday"], "10:00", "22:00"),
    (["Friday", "Saturday"], "10:00", "23:00"),
]

# Security and caching rules, in the format Netlify and Cloudflare Pages read.
# The page and the films belong together, so a phone always asks whether its copies are still the current ones. When they are,
# nothing is downloaded again. Pictures are kept for a day without asking.
HEADERS = """/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'
/
  Cache-Control: public, max-age=0, must-revalidate
/media/*
  Cache-Control: public, max-age=86400, stale-while-revalidate=604800
/intro-*
  Cache-Control: public, max-age=0, must-revalidate
"""

NOT_FOUND = """<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Page not found | Classic Pizza</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><style>body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:18px;padding:24px;text-align:center;font:18px/1.5 system-ui,sans-serif;color:#15110f}h1{margin:0;font-size:34px;line-height:1.15}a{display:inline-block;background:#e00000;color:#fff;font-weight:700;text-decoration:none;padding:15px 28px;border-radius:99px}</style></head><body><h1>That page isn’t on the menu.</h1><p>Essa página não está no cardápio.</p><a href="/">Back to Classic Pizza</a></body></html>
"""

SITEMAP = """<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{address}/</loc></url></urlset>
"""


def cut(text, start, end):
    """Takes out one piece, from start up to and including end."""
    assert text.count(start) == 1, (text.count(start), start)
    i = text.index(start)
    return text[:i] + text[text.index(end, i) + len(end) :]


def restaurant(anchor, town, street, zip_code, phone, order):
    """One kitchen, described the way search engines read it."""
    return {
        "@type": "Restaurant",
        "@id": f"{ADDRESS}/#{anchor}",
        "name": f"Classic Pizza Restaurant, {town}",
        "url": ADDRESS + "/",
        "telephone": phone,
        "image": ADDRESS + "/share.jpg",
        "servesCuisine": ["Pizza", "Greek", "Brazilian"],
        "acceptsReservations": False,
        "menu": ADDRESS + "/#menu",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": street,
            "addressLocality": town,
            "addressRegion": "MA",
            "postalCode": zip_code,
            "addressCountry": "US",
        },
        "openingHoursSpecification": [
            {"@type": "OpeningHoursSpecification", "dayOfWeek": days, "opens": opens, "closes": closes}
            for days, opens, closes in OPENING_HOURS
        ],
        "potentialAction": {"@type": "OrderAction", "target": order},
        "sameAs": ["https://www.facebook.com/classicpizza1", "https://www.instagram.com/Classicpizzamilford"],
    }


def build_preview():
    for folder in (PREVIEW, LIVE):
        shutil.rmtree(folder, ignore_errors=True)  # nothing from an earlier build stays behind
    shutil.copytree(V2 + "site/", PREVIEW, dirs_exist_ok=True)
    copy_films(V2, PREVIEW)
    page = read(V2 + "site/index.html")
    page = add_film(page, V2, storage_key="classic-pizza", after='<link rel="artifact-thumbnail" href="share.jpg">')
    about = 'content="A preview website for Classic Pizza, a pizzeria in Marlborough and Milford, Massachusetts'
    page = replace_once(page, about + ". Drag", about + ", opening with a short film. Drag")
    write(PREVIEW + "index.html", page)
    return page


def build_live(page):
    shutil.copytree(PREVIEW, LIVE, dirs_exist_ok=True)
    page = replace_once(page, "/*LIVE*/false", "/*LIVE*/true")
    page = cut(page, '<meta name="claude:search"', '">\n')
    page = cut(page, '<link rel="artifact-thumbnail"', '">')
    page = cut(page, "<!-- The picture and text people see", "-->\n")
    kitchens = [
        restaurant("marlborough", "Marlborough", "72 Hosmer St", "01752", "+1-508-485-6999", ORDERING + "/intro"),
        restaurant("milford", "Milford", "179 Main St", "01757", "+1-508-473-1119", ORDERING + "-milford/intro"),
    ]
    facts = json.dumps({"@context": "https://schema.org", "@graph": kitchens}, separators=(",", ":"))
    page = replace_once(
        page,
        '<meta name="robots" content="noindex,nofollow">',
        f'<link rel="canonical" href="{ADDRESS}/"><script type="application/ld+json">{facts}</script>',
    )
    page = page.replace("https://classicpizza1.com/share.jpg", ADDRESS + "/share.jpg")
    page = page.replace('content="https://classicpizza1.com/"', f'content="{ADDRESS}/"')
    for word in ("noindex", "demo", "Demo", "concept", "Concept", "claude", "artifact", "simulat"):
        assert word not in page.replace("demonstr", ""), "a preview word is left in the live site: " + word

    write(LIVE + "index.html", page)
    write(LIVE + "robots.txt", f"User-agent: *\nAllow: /\nSitemap: {ADDRESS}/sitemap.xml\n")
    write(LIVE + "sitemap.xml", SITEMAP.format(address=ADDRESS))
    write(LIVE + "404.html", NOT_FOUND)
    write(LIVE + "_headers", HEADERS)


def report(name, folder):
    files = [os.path.join(where, file) for where, _, names in os.walk(folder) for file in names]
    print(name, len(files), "files", sum(map(os.path.getsize, files)) // 1024, "KB")


if __name__ == "__main__":
    build_live(build_preview())
    report("preview", PREVIEW)
    report("live site for " + ADDRESS, LIVE)
