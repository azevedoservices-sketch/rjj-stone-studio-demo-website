// Provider-only adapter. No account secrets or customer images are retained here.
const VISION_MODEL="@cf/black-forest-labs/flux-2-klein-4b";
const STONES=Object.freeze({qzite:"Taj Mahal style warm ivory quartzite, layered subtle gold and taupe veining",marble:"Calacatta style white marble, distinctive gray and gold veins",granite:"deep charcoal black natural granite with fine mineral texture",quartz:"creamy ivory engineered quartz with restrained fine movement"});
const SPACES=["Kitchen countertops","Bathroom or vanity","Fireplace","Tile or backsplash"];
const SURFACES=["Countertops and island","Island only","Vanity top","Fireplace surround","Backsplash only","All existing stone surfaces"];
const FINISHES=["Polished","Honed","Leathered"];
function visionPrompt(space,surface,material,finish,notes){
 if(!SPACES.includes(space)||!SURFACES.includes(surface)||!Object.hasOwn(STONES,material)||!FINISHES.includes(finish)||typeof notes!=="string"||notes.length>400)throw new Error("Invalid design options.");
 return ["Edit the provided reference photo to visualize a highly realistic stone surface installation.", "Preserve exact camera position, perspective, room layout, lighting, walls, cabinetry, appliances, furniture and all existing objects; do not redesign the room.", "Only replace existing surface(s) corresponding to: "+surface+" in "+space+".", "Material: "+STONES[material]+". Finish: "+finish+".", "Optional aesthetic preference: "+(notes||"Keep the rest of the scene untouched")+".", "Do not change room geometry, add objects or people, remove structural elements, or add text. Material selection is conceptual, not a specific inventory slab. High-end realistic architectural photography."].join(" ");
}
function visionDimensions(width,height){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<32||height<32||width>512||height>512)throw new Error("Reference dimensions must be between 32 and 512 pixels per side.");
  const factor=1024/Math.max(width,height);
  const round=n=>Math.max(256,Math.min(1024,Math.round(n*factor/32)*32));
  return {width:round(width),height:round(height)};
}
async function runVision({account,token,image,width,height,space,surface,material,finish,notes},fetcher=fetch){
  if(!/^[a-f0-9]{32}$/i.test(account||"")||typeof token!=="string"||!token)throw new Error("AI service is not configured.");
  if(!(image instanceof Blob)||!["image/jpeg","image/png"].includes(image.type)||image.size<32||image.size>512*1024)throw new Error("Invalid or oversized reference photo.");
  const prompt=visionPrompt(space,surface,material,finish,notes);
  const size=visionDimensions(width,height);
  const body=new FormData();
  body.set("prompt",prompt);
  body.set("width",String(size.width));body.set("height",String(size.height));
  body.set("input_image_0",image,image.type==="image/png"?"reference.png":"reference.jpg");
  const response=await fetcher("https://api.cloudflare.com/client/v4/accounts/"+account+"/ai/run/"+VISION_MODEL,{
    method:"POST",headers:{Authorization:"Bearer "+token},body,signal:AbortSignal.timeout(60000)
  });
  if(response.status===429)throw new Error("The AI service is at capacity. Please try again later.");
  if(response.status===400){const e=await response.json().catch(()=>({}));if((e.errors||[]).some(x=>Number(x.code)===3030))throw new Error("AI output flagged.");}
  if(!response.ok)throw new Error("The AI service could not create a concept.");
  const type=response.headers.get("content-type")||"";
  let result;
  if(type.startsWith("image/"))result=await response.blob();
  else {
    const json=await response.json();const image=json?.result?.image;
    if(typeof image!=="string"||!image||image.length>12*1024*1024)throw new Error("AI service returned an invalid result.");
    const raw=atob(image.replace(/^data:image\/[^;]+;base64,/,""));
    result=new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:"image/jpeg"});
  }
  if(result.size<32||result.size>8*1024*1024)throw new Error("AI result size invalid.");
  const head=new Uint8Array(await result.slice(0,12).arrayBuffer());
  const mime=head[0]===0xff&&head[1]===0xd8?"image/jpeg":head[0]===137&&head[1]===80&&head[2]===78&&head[3]===71?"image/png":head[0]===82&&head[1]===73&&head[2]===70&&head[3]===70&&head[8]===87&&head[9]===69&&head[10]===66&&head[11]===80?"image/webp":null;
  if(!mime)throw new Error("AI service returned an unsupported image.");
  return new Blob([result],{type:mime});
}
