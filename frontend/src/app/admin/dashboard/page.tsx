"use client";
import { useEffect,useState } from "react";
import Link from "next/link";
import { House,LayoutGrid,UserRound,Users,Inbox,Phone,Target,DollarSign,GraduationCap,Contact,ChevronRight,Search,Filter,Clover,Languages,Sun,Bell,KeyRound,Tag,Building2,Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import AdminTop from "@/components/AdminTop";
import AdminSide from "@/components/AdminSide";
import "./admin.css";

const PER=10;

export default function Admin() {
 const [items,setItems]=useState<any[]>([]); const [ready,setReady]=useState(false); const [notice,setNotice]=useState("Sign in as an administrator.");
 const [q,setQ]=useState(""); const [status,setStatus]=useState(""); const [page,setPage]=useState(0);
 async function call(path:string,method="GET"){
  const token=(await supabase?.auth.getSession())?.data.session?.access_token;
  if(!token)return null;
  const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/properties/admin/${path}`,{method,headers:{Authorization:`Bearer ${token}`}});
  if(!r.ok)throw new Error("Request refused. Check that you have the admin role.");
  return r.json();
 }
 async function load(){try{const d=await call("all");if(d){setItems(d);setReady(true);setNotice("")}}catch(e){setNotice((e as Error).message)}}
 useEffect(()=>{load()},[]);
 async function publish(id:string){try{await call(`${id}/publish`,"POST");await load()}catch(e){setNotice((e as Error).message)}}

 const now=new Date();
 const inMonth=(p:any,back:number)=>{const d=new Date(now.getFullYear(),now.getMonth()-back,1),c=new Date(p.created_at);return c.getMonth()===d.getMonth()&&c.getFullYear()===d.getFullYear()};
 const change=(list:any[])=>{const a=list.filter(p=>inMonth(p,0)).length,b=list.filter(p=>inMonth(p,1)).length;return b?`${a>=b?"+":""}${((a-b)/b*100).toFixed(2)}%`:""};
 const live=items.filter(p=>p.status==="published");
 const stats=[
  ["Total Revenue","—","",DollarSign,"#fbb604"],
  ["Property Rent",ready?items.length:"—",change(items),KeyRound,"#7773fa"],
  ["Property Sale","—","",Tag,"#fd9255"],
  ["Available Property",ready?live.length:"—",change(live),Building2,"#9ac31c"],
 ] as const;
 // Fill with 12 monthly totals (oldest first) once payments are recorded.
 const revenue:number[]=[];
 const top=Math.max(1,...revenue);
 const found=items.filter(p=>(!status||p.status===status)&&`${p.title} ${p.property_code} ${p.owner?.email}`.toLowerCase().includes(q.toLowerCase()));
 const pages=Math.max(1,Math.ceil(found.length/PER));

 return <div className="ad">
  <AdminSide on="Admin Dashboard"/>
   <main><header className="row"><AdminTop/></header>
   <h1>Overview</h1>
   {notice&&<p className="box">{notice}</p>}
   <div className="stats">{stats.map(([label,value,diff,Icon,color])=><div className="box" key={label}><div className="row"><span className="ico" style={{background:color}}><Icon/></span>{label}</div><div className="row"><strong>{value}</strong><span className="up end">{diff}</span></div></div>)}</div>
   <div className="mid">
    <div className="box"><div className="row"><h2>Revenue</h2><select className="end" aria-label="Period" disabled><option>Month</option></select></div>{!revenue.length&&<small>No payment data yet</small>}
     <div className="chart"><div className="axis"><span>100%</span><span>75%</span><span>25%</span><span>0%</span></div>
      {Array.from({length:12},(_,i)=><div className="col" key={i}><i className={i===11?"now":""} style={{height:(revenue[i]||0)/top*250}}/>{new Date(now.getFullYear(),now.getMonth()-11+i,1).toLocaleString("en-KE",{month:"short"})}</div>)}
     </div></div>
    <div className="box"><h2>Worldwide Customers</h2><small>No customer data yet</small><iframe title="World map" src="https://maps.google.com/maps?ll=15,10&z=1&output=embed"/><div className="row legend">{[["United States","#9ac31c"],["Europe","#fbb604"],["Others","#94a3b8"]].map(([l,c])=><span key={l}><em style={{background:c}}/>{l}</span>)}</div></div>
   </div>
   <div className="box" style={{overflowX:"auto"}}>
    <div className="row"><h2>Property Listings</h2><label className="find end"><Search size={18}/><input aria-label="Search listings" placeholder="Search" value={q} onChange={e=>{setQ(e.target.value);setPage(0)}}/></label>
     <label className="find"><Filter size={18}/><select aria-label="Filter by status" value={status} onChange={e=>{setStatus(e.target.value);setPage(0)}}><option value="">Filter</option>{[...new Set(items.map(p=>p.status))].map(s=><option key={s}>{s}</option>)}</select></label>
     <button className="add" disabled title="Only landlords can add listings for now">Add item <Plus size={16}/></button></div>
    <table><thead><tr>{["Name","Owner Info","Property Price","Category","Listed Date","Status",""].map(h=><th key={h}>{h}</th>)}</tr></thead>
     <tbody>{found.slice(page*PER,(page+1)*PER).map(p=><tr key={p.id}>
      <td>{p.title}<small>{p.property_code}</small></td><td>{p.owner?.name||"—"}<small>{p.owner?.email}</small></td>
      <td>KSh {Number(p.monthly_rent).toLocaleString("en-KE")}</td><td><span className="pill rent">Rent</span><small>{p.property_categories?.name}</small></td>
      <td>{new Date(p.created_at).toLocaleDateString("en-KE",{month:"short",day:"2-digit",year:"numeric"})}</td><td><span className={`pill ${p.status}`}>● {p.status}</span></td>
      <td><details><summary aria-label="Actions">•••</summary>{p.status==="draft"&&<button onClick={()=>publish(p.id)}>Publish</button>}{p.status==="published"&&<Link href={`/properties/${p.id}`}>View</Link>}</details></td></tr>)}</tbody>
    </table>
    <div className="row" style={{marginTop:16}}><button disabled={!page} onClick={()=>setPage(page-1)}>← Prev</button><span className="nums">{Array.from({length:pages},(_,i)=>i).filter(i=>i<2||i===pages-1||Math.abs(i-page)<2).map((i,k,l)=><span key={i}>{k>0&&i-l[k-1]>1&&"… "}<button className={i===page?"cur":""} onClick={()=>setPage(i)}>{i+1}</button></span>)}</span><button disabled={page+1>=pages} onClick={()=>setPage(page+1)}>Next →</button></div>
   </div>
  </main>
 </div>;
}
