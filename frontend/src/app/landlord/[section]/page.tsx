"use client";
import { use,useEffect,useState } from "react";
import { notFound } from "next/navigation";
import LandlordSide from "@/components/LandlordSide";
import { supabase } from "@/lib/supabase";
const pages:Record<string,string>={properties:"Title,Code,Rent,Status",payments:"Date,Tenant,Amount,Status",maintenance:"Request,Property,Status",inbox:"From,Subject,Date",tenants:"Name,Property,Lease ends",transactions:"Date,Reference,Amount",finance:"Month,Income,Expenses",commissions:"Property,Amount,Status",reports:"Report,Period",markets:"Area,Average rent",investors:"Name,Property",calendar:"Date,Event"};
export default function Section({params}:{params:Promise<{section:string}>}) {
 const {section}=use(params); const [rows,setRows]=useState<string[][]>([]); const [shut,setShut]=useState(false); const [msg,setMsg]=useState("");
 useEffect(()=>{(async()=>{
  if(!["properties","clients","users","user-dashboard"].includes(section))return;
  const token=(await supabase?.auth.getSession())?.data.session?.access_token; if(!token)return setMsg("Please sign in.");
  const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/properties/landlord/mine`,{headers:{Authorization:`Bearer ${token}`}}); if(!r.ok)return setMsg("Could not load records.");
  const d:any[]=await r.json();
  setRows(section==="properties"?d.map(p=>[p.title,p.property_code,`KSh ${Number(p.monthly_rent).toLocaleString("en-KE")}`,p.status]):[...new Map(d.filter(p=>p.owner).map(p=>[p.owner.email,[p.owner.name||"—",p.owner.email,"Landlord"]])).values()]);
 })()},[section]);
 const cols=pages[section]?.split(","); if(!cols)notFound();
 const title=section.replace(/-/g," ").replace(/^./,c=>c.toUpperCase());
 return <div className={`ll ${shut?"shut":""}`}><LandlordSide on={section==="hrm"?"HRM":section.split("-").map(x=>x[0].toUpperCase()+x.slice(1)).join(" ")} toggle={()=>setShut(!shut)}/>
  <main style={{padding:22,minWidth:0}}><h1>{title}</h1>{msg&&<p>{msg}</p>}<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left",borderSpacing:"0 14px"}}><thead><tr>{cols.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>{!rows.length&&<p>No records yet.</p>}</main></div>;
}
