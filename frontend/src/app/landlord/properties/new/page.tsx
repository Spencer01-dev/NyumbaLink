"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { captureHere } from "@/lib/geo";

const EMPTY = { title: "", description: "", monthly_rent: "", deposit_amount: "", bedrooms: "0", bathrooms: "1", location_id: "", category_id: "", latitude: "", longitude: "", house_number: "", address_description: "" };

export default function NewProperty() {
 const [form,setForm]=useState(EMPTY);
 const [status,setStatus]=useState(""); const [busy,setBusy]=useState(false);
 const [locations,setLocations]=useState<{id:string;town:string;estate:string|null;county:string}[]>([]);
 const [categories,setCategories]=useState<{id:string;name:string}[]>([]);
 const [photos,setPhotos]=useState<File[]>([]);
 const [locating,setLocating]=useState(false); const [accuracy,setAccuracy]=useState<number|null>(null);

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

 async function useMyLocation(){
  setLocating(true);setStatus("");
  try{
   const here=await captureHere();
   setForm(f=>({...f,latitude:here.lat.toFixed(6),longitude:here.lng.toFixed(6)}));
   setAccuracy(here.accuracy);
   if(here.accuracy>50)setStatus(`Location saved, but GPS accuracy is about ${Math.round(here.accuracy)} m. Stand outside near the house and tap again for a better pin.`);
  }catch(e){setStatus(e instanceof Error?e.message:"Could not get location");}
  finally{setLocating(false);}
 }

 async function submit(e:React.FormEvent) {
  e.preventDefault();
  if(!supabase){setStatus("Configure Supabase first.");return;}
  if(!form.latitude||!form.longitude){setStatus("Set the exact location first: stand at the house and tap \"Use my exact location\".");return;}
  const {data}=await supabase.auth.getSession(); const token=data.session?.access_token;
  if(!token){setStatus("Please sign in first.");return;}
  const formElement=e.target as HTMLFormElement;
  setBusy(true);setStatus("Saving…");
  try{
   const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/properties`,{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({
    title:form.title,house_number:form.house_number.trim()||null,description:form.description,address_description:form.address_description.trim(),location_id:form.location_id,category_id:form.category_id,
    monthly_rent:Number(form.monthly_rent),deposit_amount:form.deposit_amount?Number(form.deposit_amount):null,
    bedrooms:Number(form.bedrooms),bathrooms:Number(form.bathrooms),
    latitude:form.latitude?Number(form.latitude):null,longitude:form.longitude?Number(form.longitude):null})});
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
   formElement.reset();setPhotos([]);setForm(EMPTY);
  }catch(e){setStatus(e instanceof Error?e.message:"Request failed");}
  finally{setBusy(false);}
 }

 return <main className="container" style={{padding:"45px 0",maxWidth:720}}>
  <h1 style={{fontSize:34}}>Add a property</h1><p className="muted">Create a draft listing for administrator review.</p>
  <form className="card" style={{padding:24,display:"grid",gap:14}} onSubmit={submit}>
   <div><label htmlFor="title">Rental / plot name</label><input id="title" name="title" required minLength={5} value={form.title} onChange={change}/></div>
   <div><label htmlFor="house_number">Vacant house numbers (separate with commas)</label><input id="house_number" name="house_number" required maxLength={300} placeholder="e.g. A1, B4, C2" value={form.house_number} onChange={change}/></div>
   <div><label htmlFor="address_description">Nearby landmarks (school, church, market, etc.)</label><input id="address_description" name="address_description" required maxLength={300} placeholder="e.g. Behind the market, next to the church" value={form.address_description} onChange={change}/></div>
   <div><label htmlFor="description">Description</label><textarea id="description" name="description" required minLength={20} rows={5} value={form.description} onChange={change}/></div>
   <div><label htmlFor="monthly_rent">Monthly rent (KES)</label><input id="monthly_rent" name="monthly_rent" type="number" min="1" required value={form.monthly_rent} onChange={change}/></div>
   <div><label htmlFor="deposit_amount">Deposit (KES)</label><input id="deposit_amount" name="deposit_amount" type="number" min="0" value={form.deposit_amount} onChange={change}/></div>
   <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
    <div><label htmlFor="bedrooms">Bedrooms</label><input id="bedrooms" name="bedrooms" type="number" min="0" value={form.bedrooms} onChange={change}/></div>
    <div><label htmlFor="bathrooms">Bathrooms</label><input id="bathrooms" name="bathrooms" type="number" min="0" value={form.bathrooms} onChange={change}/></div>
   </div>
   <div><label htmlFor="location_id">Location</label><select id="location_id" name="location_id" required value={form.location_id} onChange={change}><option value="">Choose a location</option>{locations.map(l=><option key={l.id} value={l.id}>{[...new Set([l.estate,l.town,l.county].filter(Boolean))].join(", ")}</option>)}</select></div>
   <div><label htmlFor="category_id">Property type</label><select id="category_id" name="category_id" required value={form.category_id} onChange={change}><option value="">Choose a property type</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
   <div className="locbox">
    <b>Exact location of the house (required)</b>
    <p className="muted small">Go to the vacant house, stand inside or right outside it, then tap the button. Tenants are guided to this exact spot, so do this while you are there.</p>
    <button type="button" className="btn" onClick={useMyLocation} disabled={locating}>{locating?"Finding your position…":form.latitude?"Update my exact location":"Use my exact location"}</button>
    {form.latitude&&<p className="small">Saved: {form.latitude}, {form.longitude}{accuracy!=null&&` · GPS accuracy about ${Math.round(accuracy)} m`}</p>}
    <details className="small muted"><summary>Or type the coordinates</summary>
     <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginTop:8}}>
      <div><label htmlFor="latitude">Latitude</label><input id="latitude" name="latitude" type="number" step="any" min="-90" max="90" placeholder="e.g. 0.0712" value={form.latitude} onChange={change}/></div>
      <div><label htmlFor="longitude">Longitude</label><input id="longitude" name="longitude" type="number" step="any" min="-180" max="180" placeholder="e.g. 37.6512" value={form.longitude} onChange={change}/></div>
     </div>
    </details>
   </div>
   <div><label htmlFor="photos">Photos (up to 8, JPG, PNG or WebP, 5 MB each)</label><input id="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={choose}/>{photos.length>0&&<p className="muted">{photos.length} selected. The first one is the cover photo.</p>}</div>
   <button className="btn" disabled={busy}>{busy?"Please wait…":"Save property draft"}</button>{status&&<p role="status" className="muted">{status}</p>}
  </form>
 </main>;
}
