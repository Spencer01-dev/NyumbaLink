"use client";
import { useEffect,useState } from "react";
import Link from "next/link";
import { Clover,ArrowLeft,House,CreditCard,Wrench,Inbox,Building2,Users,Receipt,CircleDollarSign,Percent,BarChart3 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import LandlordSide from "@/components/LandlordSide";
import "./landlord.css";


export default function LandlordDashboard() {
 const [items,setItems]=useState<any[]>([]); const [ready,setReady]=useState(false); const [shut,setShut]=useState(false);
 const [notice,setNotice]=useState("Sign in to view your landlord dashboard.");
 useEffect(()=>{(async()=>{
  const token=(await supabase?.auth.getSession())?.data.session?.access_token;
  if(!token)return;
  try{
   const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/properties/landlord/mine`,{headers:{Authorization:`Bearer ${token}`}});
   if(!r.ok)throw new Error("Could not load listings. Check that your landlord profile is active.");
   setItems(await r.json());setReady(true);setNotice("");
  }catch(e){setNotice(e instanceof Error?e.message:"Unable to load dashboard");}
 })()},[]);
 const now=new Date();
 const added=(back:number)=>{const d=new Date(now.getFullYear(),now.getMonth()-back,1);return items.filter(p=>{const c=new Date(p.created_at);return c.getMonth()===d.getMonth()&&c.getFullYear()===d.getFullYear()}).length};
 const before=added(1), diff=before?`${((added(0)-before)/before*100).toFixed(1)}%`:"";
 const stats=[["Total property",ready?items.length:"—",diff,Building2],["Total tenants","—","",Users],["Total income","—","",CreditCard]] as const;

 return <div className={`ll ${shut?"shut":""}`}>
  <LandlordSide on="Home" toggle={()=>setShut(!shut)}/>
  <main>
   <section><h1>Overview</h1><p>Real-time information and activities of your property.</p>{notice&&<p role="status">{notice}</p>}
    <div className="strip">{stats.map(([label,value,change,Icon])=><div className="card stat" key={label}><div className="round"><Icon size={18}/></div><p>{label}</p><div className="between"><strong>{value}</strong>{change&&<span><span className="chip">{change}</span> last month</span>}</div></div>)}</div></section>
   <section id="properties"><div className="between"><h2>Properties</h2><Link className="add" href="/landlord/properties/new">Add property</Link></div>
    <div className="strip">{items.map(p=>{const img=p.property_images?.[0]?.url;return <div className="card" key={p.id}>
     <div className="photo" style={img?{backgroundImage:`url("${img}")`}:undefined}>{!img&&"No photo yet"}</div>
     <div className="body between"><b>{p.title}</b><span className="chip">{p.status==="published"?"Active":p.status}</span></div>
     <div className="foot"><p>Lease remaining</p><div className="between"><House size={16}/><b>—</b><span className="bar"/></div></div>
    </div>})}{ready&&!items.length&&<p>No properties yet. Add your first one.</p>}</div></section>
   <section><h2>Maintenance requests</h2><p>No maintenance requests to show.</p></section>
  </main>
 </div>;
}
