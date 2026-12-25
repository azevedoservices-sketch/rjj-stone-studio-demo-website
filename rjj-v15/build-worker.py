import pathlib,re,shutil
root=pathlib.Path('web');out=pathlib.Path('dist');shutil.rmtree(out,ignore_errors=True);(out/'server').mkdir(parents=True)
# Files Cloudflare serves directly. The deploy uses the photo crops and compressed fonts.
n=0
for p in sorted(root.rglob('*')):
 if not p.is_file() or p.suffix=='.ttf' or p.name in('spaces.webp','film-slab.webp'):continue
 to=out/'public'/p.relative_to(root);to.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,to);n+=1
worker='\n'.join(pathlib.Path('worker/'+f).read_text() for f in('engine.js','auth.js','operations.js','routes.js'))
(out/'server/index.js').write_text(worker)
# One source for the security headers: worker/routes.js.
block=re.search(r'const staticHeaders=\{(.*)\};',worker).group(1)
headers=re.findall(r'"([\w-]+)":"([^"]*)"',block);assert any(k=='content-security-policy' for k,_ in headers)
(out/'public/_headers').write_text('/*\n'+''.join(f'  {k}: {v}\n' for k,v in headers)+'/assets/*\n  cache-control: public, max-age=86400\n')
print('Built',n,'files; worker',len(worker),'bytes')
