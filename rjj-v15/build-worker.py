import base64,json,mimetypes,pathlib,shutil
root=pathlib.Path('web');out=pathlib.Path('dist');shutil.rmtree(out,ignore_errors=True);(out/'server').mkdir(parents=True);(out/'.openai').mkdir()
assets={}
for p in root.rglob('*'):
 if not p.is_file():continue
 # The deploy uses the individual photo crops and compressed fonts.
 if p.suffix=='.ttf' or p.name in ('spaces.webp','film-slab.webp'):continue
 path='/'+str(p.relative_to(root));media=mimetypes.guess_type(p.name)[0] or 'application/octet-stream'
 if media.startswith('text/') or media in ['application/javascript','application/xml']:media+='; charset=utf-8'
 if p.name=='index.html':path=path[:-len('index.html')]
 assets[path]=[media,base64.b64encode(p.read_bytes()).decode()]
body='const ASSETS='+json.dumps(assets,separators=(',',':'))+';\n'+pathlib.Path('worker/engine.js').read_text()+'\n'+pathlib.Path('worker/operations.js').read_text()+'\n'+pathlib.Path('worker/routes.js').read_text()
(out/'server/index.js').write_text(body)
shutil.copyfile('.openai/hosting.json',out/'.openai/hosting.json')
print('Built',len(assets),'assets and routes;',len(body),'bytes')
