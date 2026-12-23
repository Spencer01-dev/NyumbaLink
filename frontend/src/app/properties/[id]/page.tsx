import Nav from "@/components/Nav";

export default async function PropertyDetail({params}:{params:Promise<{id:string}>}) {
 const {id}=await params; let p:any=null;
 try{const r=await fetch(`${process.env.NEXT_PUBLIC_API_URL}/properties/${id}`,{cache:"no-store"});if(r.ok)p=await r.json()}catch{}
 if(!p)return <div className="cu"><Nav on="Rent"/><main className="page"><h1>Property not found</h1><p>This listing may have been removed.</p></main></div>;
 const exact=p.latitude!=null&&p.longitude!=null;
 const area=[p.locations?.estate,p.locations?.town,p.locations?.county].filter(Boolean).join(", ");
 const at=exact?`${p.latitude},${p.longitude}`:`${area}, Kenya`;
 const phone=String(p.contact_phone||"").replace(/\D/g,"").replace(/^0/,"254");
 const msg=encodeURIComponent(`Hello, I found ${p.title} (${p.property_code}) on NyumbaLink. Is it still vacant?`);
 return <div className="cu"><Nav on="Rent"/><main className="page">
  <h1>{p.title}</h1><p>{area}</p>
  <div className="cards">{(p.property_images||[]).filter((i:any)=>i.url).map((i:any)=><img key={i.url} src={i.url} alt={p.title} style={{width:"100%",height:200,objectFit:"cover",borderRadius:8}}/>)}</div>
  <h2>KSH. {Number(p.monthly_rent).toLocaleString("en-KE")} per month</h2>
  <p>{p.bedrooms} bedrooms, {p.bathrooms} bathrooms{p.deposit_amount?`, deposit KSH. ${Number(p.deposit_amount).toLocaleString("en-KE")}`:""}</p>
  <p>{p.description}</p>
  <h2>Contact the owner</h2>
  {phone?<><p>{p.contact_name} {p.contact_phone}</p><div className="row"><a href={`tel:+${phone}`}>Call owner</a><a href={`https://wa.me/${phone}?text=${msg}`} target="_blank" rel="noreferrer">WhatsApp owner</a></div></>:<p>The owner has not added a phone number yet.</p>}
  <h2>Location</h2>
  {!exact&&<p>The exact pin has not been added. This map shows the general area.</p>}
  <iframe title="House location" src={`https://maps.google.com/maps?q=${encodeURIComponent(at)}&z=${exact?17:14}&output=embed`} style={{width:"100%",height:320,border:0,borderRadius:12}}/>
  {exact&&<p><a href={`https://www.google.com/maps/dir/?api=1&destination=${at}`} target="_blank" rel="noreferrer">Get directions to this house</a></p>}
 </main></div>;
}
