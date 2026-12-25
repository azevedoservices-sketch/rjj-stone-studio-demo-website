"""Builds a stand-alone design preview: the pages without the server.

Usage: python3 preview/build.py OUTPUT_FOLDER
Nothing can be sent from it, and every form says so. Never deploy it as the website.
"""
import base64,json,mimetypes,re,shutil,sys
from pathlib import Path
here=Path(__file__).resolve().parent
web=here.parent/'web'
out=Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=True)
mimetypes.add_type('image/webp','.webp')
mimetypes.add_type('font/woff2','.woff2')

def data(p):
    return 'data:'+mimetypes.guess_type(p.name)[0]+';base64,'+base64.b64encode(p.read_bytes()).decode()

def once(s,a,b):
    assert s.count(a)==1,(a,s.count(a))
    return s.replace(a,b)

# Images drawn onto a canvas must be inline: the preview frame has no origin of its own.
drawn=['hero','hero-stone-map','concept-marble','concept-granite','concept-quartz','textures','film-macro','film-fabrication']
files={'assets/'+n+'.webp':data(web/'assets'/(n+'.webp')) for n in drawn}
(out/'images.js').write_text('window.RJJ_FILES='+json.dumps(files)+';\n')

for name in ['preview.js','studio-frame.js']:
    shutil.copy(here/name,out/name)
for name in ['app','live-studio','light','sample','router','brief']:
    s=(web/(name+'.js')).read_text()
    if name=='app':
        s=once(s,'window.location.href="mailto:info@rjjgranite.com?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body)',
               'RJJ_NOTE("Email drafts open on the website, not in this preview.")')
    (out/(name+'.js')).write_text(s)
s=(web/'pro.js').read_text()
(out/'pro.js').write_text(re.sub(r'(?<![\w.])location\.(href|search|origin|pathname)',r'RJJ_LOC.\1',s))

PAGES_CSS='''
/* Preview only */
#proPage{padding:0;background:#f4f1ea}
#proPage iframe{display:block;width:100%;height:calc(100dvh - 78px);border:0}
@media(max-width:900px){#proPage iframe{height:calc(100dvh - 68px)}}
body[data-page=pro] footer,body[data-page=pro] .concierge-launch{display:none}
body:not([data-page=pro])>main>[data-page=pro]{display:none}
body[data-page=pro]>main>[data-page]:not([data-page=pro]){display:none!important}
'''
PRO_CSS='''
/* Preview only: the page around it supplies the menu and Back. */
.studio-pro .top,.studio-pro .bottom{display:none}
.studio-pro .visual,.studio-pro .estimate-total{top:16px}
@media(max-width:900px){.studio-pro .visual{top:0}}
'''
for css in web.glob('*.css'):
    s=css.read_text()
    s=re.sub(r"url\(['\"]?/?(assets/[\w.-]+\.woff2)['\"]?\)",lambda m:'url('+data(web/m[1])+')',s)
    s=re.sub(r"url\((['\"]?)/assets/",r'url(\1assets/',s)
    s+={'pages.css':PAGES_CSS,'pro.css':PRO_CSS}.get(css.name,'')
    (out/css.name).write_text(s)

def page(s,title,about,after):
    s=re.sub(r'<meta property="og:[^>]*>|<meta name="twitter:[^>]*>|<script type="application/ld\+json">.*?</script>|<link rel="(?:preload|prefetch)"[^>]*>','',s,flags=re.S)
    s=re.sub(r'<title>.*?</title>','<title>'+title+'</title><meta name="claude:search" content="'+about+'">',s,count=1)
    s=re.sub(r'(<(?:link|script|img|source)\b[^>]*?(?:href|src)=")/',r'\1',s)
    s=s.replace("url('/assets/","url('assets/").replace('?v=14','')
    i=s.index('<script defer')
    s=s[:i]+'<script defer src="images.js"></script><script defer src="preview.js"></script>'+s[i:]
    return once(s,'</head>',after+'</head>')

s=page((web/'index.html').read_text(),'RJJ Marble &amp; Granite v15 preview',
 'Design preview of a website for a marble and granite countertop company. Visitors move between home, materials, projects, craft and visit pages with a Back button, open project photographs, change the stone in a kitchen and use Stone Studio Pro for a sample design and estimate. Dark stone and champagne look. Forms do not send in this preview.',
 '<script defer src="studio-frame.js"></script>')
s=once(s,'</main>','<section data-page="pro" id="proPage" aria-label="Stone Studio Pro"></section></main>')
(out/'index.html').write_text(s)
s=page((web/'studio-pro.html').read_text(),'Stone Studio Pro preview',
 'Stone design tool inside a countertop company website preview. Visitors compare stones on a sample kitchen or their own photo, enter dimensions for an example estimate and draft a request. Forms do not send in this preview.','')
s=once(s,'<html lang="en">','<html lang="en" data-preview="pro">')
(out/'studio-pro.html').write_text(s)
shutil.copytree(web/'assets',out/'assets',dirs_exist_ok=True,ignore=shutil.ignore_patterns('*.ttf','*.txt','*.woff2'))
made=[p for p in out.rglob('*') if p.is_file()]
print('Preview:',len(made),'files,',round(sum(p.stat().st_size for p in made)/1e6,1),'MB')
