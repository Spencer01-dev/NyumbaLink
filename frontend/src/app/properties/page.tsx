"use client";
import { useEffect,useRef,useState } from "react";
import Link from "next/link";
import { AlarmClock,Bath,Bed,Heart,House,LayoutGrid,List,ListFilter,Search,Tag } from "lucide-react";
import Nav from "@/components/Nav";
import ResultsMap,{Bounds,position} from "@/components/ResultsMap";

export default function Browse() {
 const [items,setItems]=useState<any[]>([]); const [notice,setNotice]=useState("Loading homes…");
 const [q,setQ]=useState(""); const [type,setType]=useState(""); const [min,setMin]=useState(""); const [max,setMax]=useState(""); const [sort,setSort]=useState("new");
 useEffect(()=>{fetch(`${process.env.NEXT_PUBLIC_API_URL}/properties?limit=100`).then(r=>{if(!r.ok)throw 0;return r.json()}).then(d=>{setItems(d);setNotice("")}).catch(()=>setNotice("Could not load homes. Refresh to try again."))},[]);
 const [beds,setBeds]=useState(""); const [list,setList]=useState(false); const [saved,setSaved]=useState<string[]>([]);
 useEffect(()=>{try{setSaved(JSON.parse(localStorage.getItem("saved")||"[]"))}catch{}},[]);
 function save(id:string){const n=saved.includes(id)?saved.filter(x=>x!==id):[...saved,id];setSaved(n);try{localStorage.setItem("saved",JSON.stringify(n))}catch{}}
 const ago=(d:string)=>{const h=Math.max(0,Math.floor((Date.now()-new Date(d).getTime())/36e5));const n=h<24?h:h<720?Math.floor(h/24):Math.floor(h/720);const u=h<24?"hour":h<720?"day":"month";return `${n} ${u}${n===1?"":"s"} ago`};
 const types=[...new Set(items.map(p=>p.property_categories?.name).filter(Boolean))] as string[];
 const matched=items.filter(p=>`${p.title} ${p.locations?.estate} ${p.locations?.town} ${p.locations?.county}`.toLowerCase().includes(q.toLowerCase())
  &&(!beds||p.bedrooms>=+beds)&&(!type||p.property_categories?.name===type)&&(!min||p.monthly_rent>=+min)&&(!max||p.monthly_rent<=+max));
 const [bounds,setBounds]=useState<Bounds|null>(null); const [follow,setFollow]=useState(true);
 const shown=matched.filter(p=>{const c=position(p);return !follow||!bounds||!c||(c[0]>=bounds[0]&&c[0]<=bounds[2]&&c[1]>=bounds[1]&&c[1]<=bounds[3])});
 if(sort!=="new")shown.sort((a,b)=>sort==="low"?a.monthly_rent-b.monthly_rent:b.monthly_rent-a.monthly_rent);
 return <div className="cu"><Nav on="Rent"/><main className="split">
  <ResultsMap items={matched} follow={follow} setFollow={setFollow} onMove={setBounds}/>
  <section className="panel">
   <form className="row" onSubmit={e=>e.preventDefault()}><input style={{flex:1}} aria-label="Location" placeholder="Enter county, town, estate etc..." value={q} onChange={e=>setQ(e.target.value)}/><button className="blue" aria-label="Search"><Search size={16}/></button><select aria-label="Listing type"><option>To rent</option></select></form>
   <b>Search result :</b><h1>{shown.length} Listings</h1>
   <div className="row">
    <label className="chip"><House size={14}/><select aria-label="Property type" value={type} onChange={e=>setType(e.target.value)}><option value="">Property Type</option>{types.map(t=><option key={t}>{t}</option>)}</select></label>
    <label className="chip"><Tag size={14}/><input type="number" aria-label="Minimum price" placeholder="Min Price" value={min} onChange={e=>setMin(e.target.value)}/></label>
    <label className="chip"><Tag size={14}/><input type="number" aria-label="Maximum price" placeholder="Max Price" value={max} onChange={e=>setMax(e.target.value)}/></label>
    <label className="chip"><ListFilter size={14}/><select aria-label="More filters" value={beds} onChange={e=>setBeds(e.target.value)}><option value="">More Filter</option>{[1,2,3,4].map(n=><option key={n} value={n}>{n}+ bedrooms</option>)}</select></label>
    <select className="end" aria-label="Sort by" value={sort} onChange={e=>setSort(e.target.value)}><option value="new">Sort by: Newest</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select>
    {[false,true].map(v=><button key={String(v)} className={`view ${list===v?"on":""}`} aria-label={v?"List view":"Grid view"} onClick={()=>setList(v)}>{v?<List size={18}/>:<LayoutGrid size={18}/>}</button>)}
   </div>
   {notice&&<p>{notice}</p>}
   {!notice&&!shown.length&&<p>No homes match. Zoom out on the map or clear a filter.</p>}
   <div className={`cards ${list?"list":""}`}>{shown.map(p=>{const img=(p.property_images?.find((x:any)=>x.is_cover)||p.property_images?.[0])?.url;const place=[p.locations?.estate,p.locations?.town,p.locations?.county].filter(Boolean).join(", ");return <article className="home" key={p.id}>
    <div className="pic" style={img?{backgroundImage:`url("${img}")`}:undefined}/><span className="badge"><AlarmClock size={14}/>{ago(p.published_at||p.created_at)}</span>
    <button className={`heart ${saved.includes(p.id)?"saved":""}`} aria-label="Save to compare" onClick={()=>save(p.id)}><Heart size={16}/></button>
    <div className="info"><b className="price">KSH. {Number(p.monthly_rent).toLocaleString("en-KE")}</b> <small>Per Month</small><p className="meta"><span>{p.bedrooms} <Bed size={14} aria-label="bedrooms"/></span><span>{p.bathrooms} <Bath size={14} aria-label="bathrooms"/></span>{p.size_sqm&&<span>{p.size_sqm}m²</span>}{p.year_built&&<span>Built: {p.year_built}</span>}</p><Link href={`/properties/${p.id}`}>{p.title}</Link><b>{place}</b></div>
   </article>})}</div>
  </section>
 </main></div>;
}
