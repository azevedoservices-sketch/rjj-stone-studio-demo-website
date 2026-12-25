// Stands in for Cloudflare's static asset binding in the Node tests and the local preview.
import fs from 'node:fs';import path from 'node:path';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'};
const root=path.resolve('dist/public');
export const ASSETS={async fetch(input){
 const file=path.resolve(root,'.'+decodeURIComponent(new URL(input.url??input).pathname));
 if(!file.startsWith(root+path.sep)||path.basename(file)==='_headers'||!fs.existsSync(file)||!fs.statSync(file).isFile())return new Response('Not found',{status:404});
 return new Response(fs.readFileSync(file),{headers:{'content-type':types[path.extname(file)]||'application/octet-stream'}});
}};
