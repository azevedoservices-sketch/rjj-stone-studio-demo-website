"""Version 2 with the finished film in front: reads v2/site, writes v2/dist. The film code in intro/ is shared with the approved page."""
import os;ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import json,os,shutil
R=ROOT+'/';S=R+'v2/site/';D=R+'v2/dist/';rd=lambda p:open(p,encoding='utf8').read()
shutil.copytree(S,D,dirs_exist_ok=True)
for f in os.listdir(R+'intro/film'):
    if f!='index.html':shutil.copy2(R+'intro/film/'+f,D+f)
h=rd(S+'index.html');I=R+'intro/';films=json.load(open(I+'films.json'))
for k in films:films[k]['size']=[os.path.getsize(D+f'intro-{k}.{e}') for e in('mp4','webm')];films[k]['calm']=[os.path.getsize(D+f'intro-{k}-calm.{e}') for e in('mp4','webm')]
gate,css,html=rd(I+'gate.js'),rd(I+'intro.css'),rd(I+'intro.html');js=rd(I+'intro.js').replace('"cp-concept-1"','"classic-pizza"').replace('/*REEL*/',rd(I+'reel.js')).replace('/*FILMS*/{}',json.dumps(films,separators=(',',':')))
def put(a,b):
    global h
    assert h.count(a)==1,(h.count(a),a);h=h.replace(a,b)
# the download starts at the very top of the head, before the fonts and pictures that are inside the page
put('<link rel="artifact-thumbnail" href="share.jpg">','<link rel="artifact-thumbnail" href="share.jpg"><script>'+gate+'</script>')
put('</style></head><body>','</style>\n<style>'+css+'</style></head><body>'+html.strip()+'<script>'+js+'</script>')
put('goal=.56,drag=null;','goal=.56,drag=null;window.cpHero={at:()=>({cx,cy,R}),go(){last=performance.now();kick()}};')
put('function step(now){raf=0;','function step(now){raf=0;if(window.cpi)return;')
put('content="A preview website for Classic Pizza, a pizzeria in Marlborough and Milford, Massachusetts. Drag','content="A preview website for Classic Pizza, a pizzeria in Marlborough and Milford, Massachusetts, opening with a short film. Drag')
open(D+'index.html','w',encoding='utf8').write(h);n=sum(len(f) for _,_,f in os.walk(D));print('dist',n,'files',sum(os.path.getsize(os.path.join(a,x)) for a,_,f in os.walk(D) for x in f)//1024,'KB')

# ---------- the live version: same page, for the restaurant's own address. SITE=https://... changes the address ----------
W=os.environ.get('SITE','https://classicpizza1.com').rstrip('/');L=R+'v2/launch/';shutil.copytree(D,L,dirs_exist_ok=True)
def drop(a,b):# take out one piece, from a up to and including b
    global h
    assert h.count(a)==1,(h.count(a),a);i=h.index(a);h=h[:i]+h[h.index(b,i)+len(b):]
put('/*LIVE*/false','/*LIVE*/true')
drop('<meta name="claude:search"','">\n');drop('<link rel="artifact-thumbnail"','">');drop('<!-- The picture and text people see','-->\n')
hours=[('Sunday','11:00','22:00'),(['Monday','Tuesday','Wednesday','Thursday'],'10:00','22:00'),(['Friday','Saturday'],'10:00','23:00')]
def shop(i,n,street,z,tel,order):return{'@type':'Restaurant','@id':W+'/#'+i,'name':'Classic Pizza Restaurant, '+n,'url':W+'/','telephone':tel,'image':W+'/share.jpg','servesCuisine':['Pizza','Greek','Brazilian'],'acceptsReservations':False,'menu':W+'/#menu',
  'address':{'@type':'PostalAddress','streetAddress':street,'addressLocality':n,'addressRegion':'MA','postalCode':z,'addressCountry':'US'},
  'openingHoursSpecification':[{'@type':'OpeningHoursSpecification','dayOfWeek':d,'opens':o,'closes':c} for d,o,c in hours],
  'potentialAction':{'@type':'OrderAction','target':order},'sameAs':['https://www.facebook.com/classicpizza1','https://www.instagram.com/Classicpizzamilford']}
O='https://order.foodtecsolutions.com/ordering/classicpizza1'
data={'@context':'https://schema.org','@graph':[shop('marlborough','Marlborough','72 Hosmer St','01752','+1-508-485-6999',O+'/intro'),shop('milford','Milford','179 Main St','01757','+1-508-473-1119',O+'-milford/intro')]}
put('<meta name="robots" content="noindex,nofollow">','<link rel="canonical" href="'+W+'/"><script type="application/ld+json">'+json.dumps(data,separators=(',',':'))+'</script>')
h=h.replace('https://classicpizza1.com/share.jpg',W+'/share.jpg').replace('content="https://classicpizza1.com/"','content="'+W+'/"')
for bad in('noindex','demo','Demo','concept','Concept','claude','artifact','simulat'):assert bad not in h.replace('demonstr',''),(bad,h[h.index(bad)-80:h.index(bad)+80])
w=lambda n,t:open(L+n,'w',encoding='utf8').write(t)
w('index.html',h);w('robots.txt','User-agent: *\nAllow: /\nSitemap: '+W+'/sitemap.xml\n')
w('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+W+'/</loc></url></urlset>\n')
w('404.html','<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Page not found | Classic Pizza</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><style>body{margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:18px;padding:24px;text-align:center;font:18px/1.5 system-ui,sans-serif;color:#15110f}h1{margin:0;font-size:34px;line-height:1.15}a{display:inline-block;background:#e00000;color:#fff;font-weight:700;text-decoration:none;padding:15px 28px;border-radius:99px}</style></head><body><h1>That page isn’t on the menu.</h1><p>Essa página não está no cardápio.</p><a href="/">Back to Classic Pizza</a></body></html>\n')
# security and caching rules, in the format Netlify and Cloudflare Pages read
w('_headers',"""/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Strict-Transport-Security: max-age=31536000
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'
/
  Cache-Control: public, max-age=0, must-revalidate
/media/*
  Cache-Control: public, max-age=604800
/intro-*
  Cache-Control: public, max-age=604800
""")
print('launch',sum(len(f) for _,_,f in os.walk(L)),'files for',W)
