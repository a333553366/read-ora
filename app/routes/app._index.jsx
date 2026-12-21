// Shopify React Router template: app/routes/app._index.jsx
import { useState, useRef, useEffect } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { authenticate } from "../shopify.server";

const fields = {
  "height": [
    "Height (px)",
    5,
    "number",
    2,
    20
  ],
  "position": [
    "Position (top or bottom)",
    "top",
    "text"
  ],
  "accent": [
    "Accent color",
    "#176457",
    "color"
  ]
};
const defaults = {active:false,...Object.fromEntries(Object.entries(fields).map(([key,f])=>[key,f[1]]))};
async function installation(admin) {
  const response = await admin.graphql(`#graphql
    query ReadoraSettings {
      currentAppInstallation {
        id
        metafield(namespace: "readora", key: "settings") { value }
      }
    }`);
  const result = await response.json();
  if (result.errors?.length || !result.data?.currentAppInstallation?.id)
    throw new Response("Unable to load Readora settings.", { status: 502 });
  return result.data.currentAppInstallation;
}

export async function loader({ request }) {
  const { admin } = await authenticate.admin(request);
  const app = await installation(admin);
  return { ...defaults, ...JSON.parse(app.metafield?.value ?? "{}") };
}

export async function action({ request }) {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData();
  const field = key => String(form.get(key) ?? "").trim();

  const cfg={active:field("active")==="on"};
  for(const [key,[label,,type,min,max]] of Object.entries(fields)){
    const v=field(key);
    const invalid=()=>({error:"Check "+label});
    if(!v || v.length>4000 || (type==="color"&&!/^#[a-f0-9]{6}$/i.test(v))) return invalid();
    if(type==="url"){
      try { if(new URL(v).protocol!=="https:")return invalid() } catch{return invalid()}
    }
    if(type==="number"&&(!Number.isInteger(+v)||+v<min||+v>max))return invalid();
    cfg[key]=type==="number"?+v:v;
  }
  
  try {
    const app = await installation(admin);
    const input = { ownerId: app.id, namespace: "readora", key: "settings",
      type: "json", value: JSON.stringify(cfg) };
    const response = await admin.graphql(`#graphql
      mutation SaveReadora($input: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $input) {
          metafields { id }
          userErrors { message }
        }
      }`, { variables: { input: [input] } });
    const result = await response.json();
    const saved = result.data?.metafieldsSet;
    if (saved?.userErrors?.length) return { error: saved.userErrors[0].message };
    if (result.errors?.length || !saved?.metafields?.[0]?.id)
      return { error: "Save failed. Please retry." };
    return { ok: true };
  } catch (error) {
    if (error instanceof Response) throw error;
    return { error: "Shopify could not save your settings. Please retry." };
  }
}

function render(root,c,demo=false){
  root.replaceChildren();
  const el=(tag,text='',parent=root)=>{
    const n=document.createElement(tag);
    n.textContent=text;
    parent.append(n);
    return n;
  };
  const button=(text,fn)=>{
    const b=el('button',text);
    b.type='button';
    b.style.cssText='margin:4px;padding:9px 14px;border:0;border-radius:8px;cursor:pointer;color:white;background:'+c.accent;
    b.onclick=fn;
    return b;
  };
  const copy=async(text,b)=>{
    try {await navigator.clipboard.writeText(text); b.textContent='Copied!'}
    catch {b.textContent='Select and copy manually'}
  };
  root.style.cssText='display:block;font:inherit;overflow-wrap:anywhere;padding:12px';
  const floating=()=>{if(!demo)Object.assign(root.style,{position:'fixed',right:'12px',bottom:'12px',background:'white',borderRadius:'12px',boxShadow:'0 2px 15px #0002',zIndex:9999})};

 root.style.padding='0';
 if(!demo)Object.assign(root.style,{position:'fixed',left:0,right:0,zIndex:99999,[c.position==='bottom'?'bottom':'top']:0});
 const bar=el('div');
 bar.style.cssText='background:'+c.accent+';height:'+c.height+'px';
 function update(){bar.style.width=(demo?64:Math.max(0,Math.min(100,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)*100)))+'%'}
 update();
 if(!demo){
   window.addEventListener('scroll',update,{passive:true});
   window.addEventListener('resize',update);
   return ()=>{window.removeEventListener('scroll',update);window.removeEventListener('resize',update)};
 }

}

export default function Settings(){
  const initial=useLoaderData(), f=useFetcher(), preview=useRef(null);
  const [cfg,set]=useState(initial), [dirty,mark]=useState(false);
  const busy=f.state!=="idle";
  useEffect(()=>render(preview.current,cfg,true),[cfg]);
  function edit(e){
    const t=e.target;
    set({...cfg,[t.name]:t.type==="checkbox"?t.checked:t.value});
    mark(true);
  }
  const card={padding:20,background:"white",border:"1px solid #ddd",borderRadius:14,minWidth:0};
  return <main style={{maxWidth:980,margin:"24px auto",padding:16,font:"14px system-ui",color:"#202223"}}>
    <h1>Readora · Reading Progress</h1><p>Save settings, then enable the app embed in your theme editor.</p>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,340px),1fr))",gap:20,alignItems:"start"}}>
      <f.Form method="post" style={card} onSubmit={()=>mark(false)}>
        <fieldset disabled={busy} style={{display:"grid",gap:16,border:0,minWidth:0}}>
          <label><input name="active" type="checkbox" checked={cfg.active} onChange={edit}/> Enable Readora</label>
          {Object.entries(fields).map(([key,[label,,type,min,max]])=>{
            const props={name:key,value:cfg[key],required:true,onChange:edit,style:{padding:6,minWidth:0}};
            return <label key={key} style={{display:"grid",gap:5}}>{label}
              {type==="textarea"?<textarea {...props} rows={6}/>:<input {...props} type={type} min={min} max={max}/>}
            </label>
          })}
          <button style={{background:"#202223",color:"white",padding:12,borderRadius:8}}>{busy?"Saving…":"Save settings"}</button>
        </fieldset>
        <p role="status">{!busy&&!dirty&&(f.data?.error||(f.data?.ok&&"Saved"))}</p>
      </f.Form>
      <section style={card}><h2>Preview · Sample data</h2><div ref={preview}/></section>
    </div>
  </main>
}
