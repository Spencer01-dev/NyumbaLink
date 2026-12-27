"use client";
import { useEffect,useState } from "react";
import { supabase } from "@/lib/supabase";

export default function PendingListings(){
 const [items,setItems]=useState<any[]>([]); const [note,setNote]=useState("Loading…");

 async function call(path:string,method="GET"){
  const token=(await supabase?.auth.getSession())?.data.session?.access_token;
  const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/properties/${path}`,{method,headers:{Authorization:`Bearer ${token}`}});
  if(!r.ok)throw new Error();
  return r.json();
 }
 async function load(){
  try{const d=await call("pending");setItems(d);setNote(d.length?"":"Nothing is waiting for review.");}
  catch{setNote("Could not load listings.");}
 }
 async function act(id:string,action:"approve"|"reject"){
  try{await call(`${id}/${action}`,"POST");await load();}
  catch{setNote("That did not work. Try again.");}
 }
 useEffect(()=>{load();},[]);

 return <section style={{marginTop:30}}><h2>Waiting for review</h2>
  {note&&<p className="muted">{note}</p>}
  {items.map(p=><div className="card" key={p.id} style={{padding:17,marginTop:10}}>
   <b>{p.title}</b><p className="muted">{p.property_code} · KSh {Number(p.monthly_rent).toLocaleString("en-KE")} · {p.locations?.estate}</p>
   <p>{p.description}</p>
   <div style={{display:"flex",gap:10}}><button className="btn" onClick={()=>act(p.id,"approve")}>Publish</button><button className="btn secondary" onClick={()=>act(p.id,"reject")}>Reject</button></div>
  </div>)}
 </section>;
}
