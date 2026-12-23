"use client";
import { useEffect,useState } from "react";
import { Bell,LayoutGrid,LogOut,Sun,UserRound } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function AdminTop(){
 const [open,setOpen]=useState(""); const [dark,setDark]=useState(false);
 useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data}:any)=>{if(!data.session)location.replace("/")})},[]);
 useEffect(()=>{document.documentElement.style.filter=dark?"invert(1) hue-rotate(180deg)":"";return()=>{document.documentElement.style.filter=""}},[dark]);
 async function signOut(){if(!supabase){location.replace("/");return;}const {error}=await supabase.auth.signOut();if(error)alert("Sign out failed. Try again.");else location.replace("/")}
 const b={background:"none",border:0,cursor:"pointer",padding:4} as const;
 return <span className="row end icons" style={{position:"relative"}}>
  <a href="/admin/user-dashboard" aria-label="User dashboard" style={b}><LayoutGrid/></a>
  <button type="button" style={b} aria-label="Light or dark" onClick={()=>setDark(!dark)}><Sun/></button>
  <button type="button" style={b} aria-label="Notifications" onClick={()=>setOpen(open==="bell"?"":"bell")}><Bell/></button>
  <button type="button" style={b} aria-label="Account" onClick={()=>setOpen(open==="me"?"":"me")}><span className="avatar"><UserRound/></span></button>
  {open&&<span style={{position:"absolute",right:0,top:"100%",zIndex:20,background:"#fff",border:"1px solid #ddd",borderRadius:8,padding:12,whiteSpace:"nowrap"}}>
   {open==="bell"?"No notifications to show":<button type="button" style={{...b,display:"flex",gap:8,alignItems:"center"}} onClick={signOut}><LogOut size={16}/> Sign out</button>}</span>}
 </span>;
}
