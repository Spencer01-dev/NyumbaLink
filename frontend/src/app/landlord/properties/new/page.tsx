"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/Shell";

export default function NewProperty() {
 const [form,setForm]=useState({title:"",description:"",monthly_rent:"",deposit_amount:"",bedrooms:"0",bathrooms:"1",location_id:"",category_id:"",contact_name:"",contact_phone:"",latitude:"",longitude:""});
 const [status,setStatus]=useState(""); const [busy,setBusy]=useState(false);
 const [locations,setLocations]=useState<{id:string;town:string;estate:string|null;county:string}[]>([]);
 const [categories,setCategories]=useState<{id:string;name:string}[]>([]);
 const [photos,setPhotos]=useState<File[]>([]);

 useEffect(()=>{(async()=>{
  if(!supabase)return;
  const [l,c]=await Promise.all([
   supabase.from("locations").select("id,county,town,estate").order("town"),
   supabase.from("property_categories").select("id,name").order("name"),
  ]);
  if(l.error||c.error){setStatus("Could not load locations and property types. Check your Supabase setup.");return;}
  setLocations(l.data||[]);setCategories(c.data||[]);
 })()},[]);

 function choose(e:React.ChangeEvent<HTMLInputElement>){
  const files=Array.from(e.target.files||[]);
  if(files.length>8||files.some(f=>f.size>5*1024*1024)){e.target.value="";setPhotos([]);setStatus("Choose up to 8 photos, each 5 MB or smaller.");return;}
  setPhotos(files);setStatus("");
 }
 function change(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>){setForm({...form,[e.target.name]:e.target.value});}
 async function submit(e:React.FormEvent){
  e.preventDefault();
  if(!supabase){setStatus("Configure Supabase first.");return;}
  const {data}=await supabase.auth.getSession(); const token=data.session?.access_token;
  if(!token){setStatus("Please sign in first.");return;}
  const formElement=e.target as HTMLFormElement;
  setBusy(true);setStatus("Saving…");
  try{
   const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/properties`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({...form,monthly_rent:Number(form.monthly_rent),deposit_amount:form.deposit_amount?Number(form.deposit_amount):null,bedrooms:Number(form.bedrooms),bathrooms:Number(form.bathrooms),latitude:form.latitude?Number(form.latitude):null,longitude:form.longitude?Number(form.longitude):null})});
   const body=await r.json(); if(!r.ok)throw new Error(typeof body.detail==="string"?body.detail:"Unable to create listing. Check the details and try again.");
   const failed:string[]=[];
   for(const [i,photo] of photos.entries()){
    setStatus(`Uploading photo ${i+1} of ${photos.length}…`);
    try{
     const u=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/properties/${body.id}/images`,{method:"POST",headers:{"Content-Type":photo.type,Authorization:`Bearer ${token}`},body:photo});
     if(!u.ok)failed.push(`${photo.name} (${(await u.json().catch(()=>({}))).detail||u.status})`);
    }catch{failed.push(`${photo.name} (connection failed)`);}
   }
   setStatus(failed.length?`Draft ${body.property_code} was saved, but these photos did not upload: ${failed.join(", ")}`:`Draft ${body.property_code} saved with ${photos.length} photo(s).`);
   formElement.reset();setPhotos([]);
   setForm({title:"",description:"",monthly_rent:"",deposit_amount:"",bedrooms:"0",bathrooms:"1",location_id:"",category_id:"",contact_name:"",contact_phone:"",latitude:"",longitude:""});
  }catch(e){setStatus(e instanceof Error?e.message:"Request failed");}
  finally{setBusy(false);}
 }
 return <Shell role="landlord"><div style={{maxWidth:720}}>
  <h1 style={{fontSize:34}}>Add a property</h1><p className="muted">Create a draft listing for administrator review.</p>
  <form className="card" style={{padding:24,display:"grid",gap:14}} onSubmit={submit}>
   <div><label>Property title</label><input name="title" required minLength={5} value={form.title} onChange={change}/></div>
   <div><label>Description</label><textarea name="description" required minLength={20} rows={5} value={form.description} onChange={change}/></div>
   <div><label>Monthly rent (KES)</label><input name="monthly_rent" type="number" min="1" required value={form.monthly_rent} onChange={change}/></div>
   <div><label>Deposit (KES)</label><input name="deposit_amount" type="number" min="0" value={form.deposit_amount} onChange={change}/></div>
   <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}><div><label>Bedrooms</label><input name="bedrooms" type="number" min="0" value={form.bedrooms} onChange={change}/></div><div><label>Bathrooms</label><input name="bathrooms" type="number" min="0" value={form.bathrooms} onChange={change}/></div></div>
   <div><label htmlFor="location_id">Location</label><select id="location_id" name="location_id" required value={form.location_id} onChange={change}><option value="">Choose a location</option>{locations.map(l=><option key={l.id} value={l.id}>{[...new Set([l.estate,l.town,l.county].filter(Boolean))].join(", ")}</option>)}</select></div>
   <div><label htmlFor="category_id">Property type</label><select id="category_id" name="category_id" required value={form.category_id} onChange={change}><option value="">Choose a property type</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
   <div><label htmlFor="photos">Photos (up to 8, JPG, PNG or WebP, 5 MB each)</label><input id="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={choose}/>{photos.length>0&&<p className="muted">{photos.length} selected. The first one is the cover photo.</p>}</div>
   <div><label>Owner name</label><input name="contact_name" required value={(form as any).contact_name||""} onChange={e=>setForm({...form,contact_name:e.target.value})}/></div>
   <div><label>Owner phone (shown to customers)</label><input name="contact_phone" required value={(form as any).contact_phone||""} onChange={e=>setForm({...form,contact_phone:e.target.value})} type="tel"/></div>
   <div><label>Latitude</label><input name="latitude" required value={(form as any).latitude||""} onChange={e=>setForm({...form,latitude:e.target.value})} type="number" step="any"/></div>
   <div><label>Longitude</label><input name="longitude" required value={(form as any).longitude||""} onChange={e=>setForm({...form,longitude:e.target.value})} type="number" step="any"/></div>
   <button type="button" className="btn" onClick={()=>navigator.geolocation.getCurrentPosition(g=>setForm(f=>({...f,latitude:String(g.coords.latitude),longitude:String(g.coords.longitude)})),()=>alert("Could not get your location. Allow location access or type the coordinates."),{enableHighAccuracy:true})}>I am at the house: use my location</button>
   <button className="btn" disabled={busy}>{busy?"Please wait…":"Save property draft"}</button>{status&&<p role="status" className="muted">{status}</p>}
  </form>
 </div></Shell>;
}
