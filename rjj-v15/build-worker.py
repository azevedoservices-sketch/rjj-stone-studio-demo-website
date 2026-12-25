import pathlib,re,shutil
root=pathlib.Path('web');out=pathlib.Path('dist');shutil.rmtree(out,ignore_errors=True);(out/'server').mkdir(parents=True)
# Files Cloudflare serves directly. The deploy uses the photo crops and compressed fonts.
n=0
for p in sorted(root.rglob('*')):
 if not p.is_file() or p.suffix=='.ttf' or p.name in('spaces.webp','film-slab.webp'):continue
 to=out/'public'/p.relative_to(root);to.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,to);n+=1
# One template, one real address per page. Search engines and visitors without scripts get the right one.
home=(root/'index.html').read_text()
pages={'materials':('Materials | RJJ Marble & Granite','Compare quartzite, marble, granite and quartz, then try each one on a kitchen island.'),
 'projects':('Projects | RJJ Marble & Granite','Countertops, islands, backsplashes and vanities photographed by RJJ Marble & Granite.'),
 'craft':('Our craft | RJJ Marble & Granite','How RJJ measures, fabricates and installs stone in-house, from slab to finished island.'),
 'visit':('Visit | RJJ Marble & Granite','Showroom address, published hours and answers to common countertop questions. Norwood, Massachusetts.')}
def once(text,pattern,value):
 text,n=re.subn(pattern,lambda m:m.group(1)+value+m.group(2),text,count=1);assert n==1,pattern;return text
for name,(title,about) in pages.items():
 page=once(home,'(<body data-page=")home(")',name)
 page=once(page,'(<title>).*?(</title>)',title);page=once(page,'(<meta name="description" content=").*?(")',about)
 page=once(page,'(<meta property="og:title" content=").*?(")',title.replace('&','&amp;'));page=once(page,'(<meta property="og:description" content=").*?(")',about.replace('&','&amp;'))
 page=once(page,'(<meta property="og:url" content="[^"]*)(")',name)
 (out/'public'/f'{name}.html').write_text(page);n+=1
worker='\n'.join(pathlib.Path('worker/'+f).read_text() for f in('engine.js','auth.js','operations.js','routes.js'))
(out/'server/index.js').write_text(worker)
# One source for the security headers: worker/routes.js.
block=re.search(r'const staticHeaders=\{(.*)\};',worker).group(1)
headers=re.findall(r'"([\w-]+)":"([^"]*)"',block);assert any(k=='content-security-policy' for k,_ in headers)
(out/'public/_headers').write_text('/*\n'+''.join(f'  {k}: {v}\n' for k,v in headers)+'/assets/*\n  cache-control: public, max-age=86400\n')
print('Built',n,'files; worker',len(worker),'bytes')
