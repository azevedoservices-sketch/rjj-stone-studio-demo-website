"""Adds the opening film to the approved page, in intro/dist. The approved page is read, never written.

Everything added is listed here, so removing the film means publishing the approved file again."""

import os

from film_parts import INTRO, add_film, copy_films, read, replace_once, write

OUT = INTRO + "dist/"
os.makedirs(OUT, exist_ok=True)

page = read(INTRO + "../classic-pizza-demo.html")
page = add_film(page, INTRO, storage_key="cp-concept-1", after="</title>")

# Two small hooks in the pizza code: tell the film where the pizza is, and hold the first slice until the film hands over.
page = replace_once(
    page,
    "goal=.56,drag=null;",
    "goal=.56,drag=null;window.cpHero={at:()=>({cx,cy,R}),go(){last=performance.now();kick()}};",
)
page = replace_once(page, "function step(now){raf=0;", "function step(now){raf=0;if(window.cpi)return;")

about = 'content="A concept website for Classic Pizza, a pizzeria in Marlborough and Milford, Massachusetts'
page = replace_once(page, about + ". Drag", about + ", opening with a short film. Drag")

copy_films(INTRO, OUT)
write(OUT + "index.html", page)
print("approved page with the film:", len(page) // 1024, "KB page,", len(os.listdir(OUT)), "files")
