"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { signInWith } from "@/lib/signin";
import PasswordInput from "@/components/PasswordInput";
import Link from "next/link";

export default function LandlordAccount() {
 const router=useRouter();
 const [mode,setMode]=useState<"signin"|"signup">("signin");
 const [name,setName]=useState(""); const [business,setBusiness]=useState(""); const [email,setEmail]=useState(""); const [phone,setPhone]=useState(""); const [password,setPassword]=useState("");
 const [status,setStatus]=useState(""); const [busy,setBusy]=useState(false); const [signedInAs,setSignedInAs]=useState("");

 useEffect(()=>{supabase?.auth.getSession().then(({data})=>setSignedInAs(data.session?.user.email||""));},[]);

 async function submit(e:React.FormEvent) {
  e.preventDefault();
  if(!supabase){setStatus("Configure Supabase URL and anon key in frontend/.env.local first.");return;}
  setBusy(true);setStatus("");
  if(mode==="signin"){
   const {error}=await signInWith(email,password);
   setBusy(false);
   if(error){setStatus(error);return;}
   router.push("/landlord/dashboard");
   return;
  }
  const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name.trim(),business_name:business.trim(),phone:phone.trim(),requested_role:"landlord"}}});
  setBusy(false);
  if(error){setStatus(error.message);return;}
  if(data.session){router.push("/landlord/dashboard");return;}
  if(data.user?.identities?.length===0){setMode("signin");setStatus("That email already has an account. Sign in instead.");return;}
  setStatus("Check your email to confirm your account, then sign in.");
 }

 async function signOut(){await supabase?.auth.signOut();setSignedInAs("");setPassword("");setStatus("");}

 const tab=(value:"signin"|"signup",label:string)=><button type="button" className={mode===value?"btn":"btn secondary"} aria-pressed={mode===value} onClick={()=>{setMode(value);setStatus("");}}>{label}</button>;

 if(signedInAs) return <main className="container" style={{padding:"50px 0",maxWidth:560}}>
  <h1 style={{fontSize:34}}>You are signed in</h1><p className="muted">{signedInAs}</p>
  <div style={{display:"flex",gap:12,flexWrap:"wrap"}}><button className="btn" onClick={()=>router.push("/landlord/dashboard")}>Open dashboard</button><button className="btn secondary" onClick={signOut}>Sign out</button></div>
 </main>;

 return <main className="container" style={{padding:"50px 0",maxWidth:560}}>
  <h1 style={{fontSize:34}}>{mode==="signin"?"Landlord sign in":"Landlord registration"}</h1>
  <p className="muted">{mode==="signin"?"Sign in to manage your listings.":"Create an account to list your properties for free."}</p>
  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>{tab("signin","Sign in")}{tab("signup","Sign up")}</div>
  <form onSubmit={submit} className="card" style={{padding:24,display:"grid",gap:15}}>
   {mode==="signup"&&<>
    <div><label htmlFor="name">Full name</label><input id="name" required value={name} onChange={e=>setName(e.target.value)}/></div>
    <div><label htmlFor="business">Business name</label><input id="business" required maxLength={180} value={business} onChange={e=>setBusiness(e.target.value)}/></div>
   </>}
   <div><label htmlFor="email">{mode==="signin"?"Email or phone number":"Email"}</label><input id="email" required type={mode==="signin"?"text":"email"} autoComplete={mode==="signin"?"username":"email"} value={email} onChange={e=>setEmail(e.target.value)}/></div>
   {mode==="signup"&&<div><label htmlFor="phone">Phone number</label><input id="phone" required value={phone} onChange={e=>setPhone(e.target.value)} placeholder="+254..."/></div>}
   <div><label htmlFor="password">Password</label><PasswordInput id="password" required minLength={mode==="signup"?8:undefined} autoComplete={mode==="signin"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)}/></div>
   <button className="btn" disabled={busy}>{busy?"Please wait…":mode==="signin"?"Sign in":"Create account"}</button>
   {mode==="signin"&&<Link href="/reset-password" className="muted small">Forgot password?</Link>}
   {status&&<p role="status" className="muted">{status}</p>}
  </form>
 </main>;
}
