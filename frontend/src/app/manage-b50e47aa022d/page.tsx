"use client";
import { useEffect,useState } from "react";
import { supabase } from "@/lib/supabase";
import PendingListings from "@/components/PendingListings";
import PasswordInput from "@/components/PasswordInput";

export default function AdminDashboard(){
 const [data,setData]=useState<any>(null); const [notice,setNotice]=useState("");
 const [email,setEmail]=useState(""); const [password,setPassword]=useState("");
 const [signedIn,setSignedIn]=useState(false); const [busy,setBusy]=useState(true);

 async function load(){
  setBusy(true);
  try{
   if(!supabase)throw new Error("Configure Supabase in frontend/.env.local first.");
   const {data:s}=await supabase.auth.getSession(); const token=s.session?.access_token;
   setSignedIn(!!token);
   if(!token)return;
   const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/admin/dashboard`,{headers:{Authorization:`Bearer ${token}`}});
   const body=await r.json(); if(!r.ok)throw new Error(body.detail||"Access denied");
   setData(body); setNotice("");
  }catch(e){setNotice(e instanceof Error?e.message:"Unable to load");}
  finally{setBusy(false);}
 }
 useEffect(()=>{load();},[]);

 async function signIn(e:React.FormEvent){
  e.preventDefault(); if(!supabase)return;
  setBusy(true); setNotice("");
  const {error}=await supabase.auth.signInWithPassword({email,password});
  if(error){setNotice(error.message);setBusy(false);return;}
  setPassword(""); await load();
 }
 async function signOut(){await supabase?.auth.signOut();setData(null);setSignedIn(false);setNotice("");}

 return <main className="container" style={{padding:"45px 0"}}><h1 style={{fontSize:34}}>Administrator dashboard</h1>
  {notice&&<p role="status" className="muted">{notice}</p>}
  {!signedIn&&<form onSubmit={signIn} className="card" style={{padding:24,display:"grid",gap:15,maxWidth:460,marginTop:20}}>
   <div><label htmlFor="email">Email</label><input id="email" type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/></div>
   <div><label htmlFor="password">Password</label><PasswordInput id="password" required autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></div>
   <button className="btn" disabled={busy}>{busy?"Please wait…":"Sign in"}</button>
      <a href="/reset-password" className="muted small">Forgot password?</a>
  </form>}
  {signedIn&&<button className="btn secondary" onClick={signOut}>Sign out</button>}
  {data&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:15,marginTop:20}}>
   {Object.entries(data).map(([k,v])=><div className="card" style={{padding:20}} key={k}><p className="muted">{k.replaceAll("_"," ")}</p><strong style={{fontSize:30}}>{String(v)}</strong></div>)}
  </div>}
  {data&&<p style={{marginTop:20}}><a className="btn" href="/admin/dashboard">Open full dashboard</a></p>}
  {data&&<PendingListings/>}
 </main>;
}
