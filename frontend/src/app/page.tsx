import Link from "next/link";
import { api } from "@/lib/api";
import PropertyCard from "@/components/PropertyCard";

async function getFeatured() {
  try { return await api<any[]>("/properties/featured"); } catch { return []; }
}

export default async function Home() {
  const properties = await getFeatured();
  return <main>
    <section style={{background:"linear-gradient(120deg,#eaf7f0,#f7fbf8)",padding:"56px 0 56px"}}>
      <div className="container" style={{maxWidth:1160,display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(320px,1fr))",gap:32,alignItems:"center"}}>
        <div>
          <span style={{color:"#087f5b",fontWeight:800}}>KIIRUA · MERU COUNTY</span>
          <h1 style={{fontSize:"clamp(36px,5vw,58px)",lineHeight:1.06,margin:"16px 0"}}>Find a place you can <span style={{color:"#087f5b"}}>call home.</span></h1>
          <p className="muted" style={{fontSize:18,lineHeight:1.7}}>Discover rental homes, apartments and rooms. Connect directly with property owners through NyumbaLink.</p>
          <form action="/properties" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:10,background:"white",padding:14,borderRadius:16,marginTop:24,border:"1px solid #e5eae7"}}>
            <input name="estate" placeholder="Estate e.g. Kiirua"/>
            <select name="category" defaultValue=""><option value="">All property types</option><option value="bedsitter">Bedsitter</option><option value="one-bedroom">One bedroom</option><option value="two-bedroom">Two bedroom</option></select>
            <input name="max_rent" type="number" placeholder="Maximum rent"/>
            <button className="btn">Search</button>
          </form>
          <div style={{display:"flex",gap:12,marginTop:20,flexWrap:"wrap"}}><Link className="btn" href="/properties">Browse properties</Link><Link className="btn secondary" href="/landlord/register">List your property free</Link></div>
        </div>
        <div className="card" style={{boxShadow:"0 18px 40px rgba(8,127,91,0.12)"}}>
          <img src="/images/hero-kiirua.jpg" alt="Residential apartments and neighborhood in Meru" style={{width:"100%",height:360,objectFit:"cover",display:"block"}}/>
        </div>
      </div>
    </section>
    <section className="container" style={{paddingTop:55}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"end",gap:15,marginBottom:20}}>
        <div><span className="muted">HANDPICKED HOMES</span><h2 style={{fontSize:30,margin:"7px 0"}}>Featured properties</h2></div>
        <Link href="/properties" style={{color:"#087f5b",fontWeight:700}}>View all →</Link>
      </div>
      {properties.length ? <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(250px,1fr))",gap:20}}>{properties.map(p=><PropertyCard key={p.id} property={p}/>)}</div> : <div className="card" style={{padding:28}}><h3>No featured properties yet</h3><p className="muted">New approved listings will appear here. Landlords can list properties for free.</p><Link className="btn" href="/landlord/register">Become a listing landlord</Link></div>}
    </section>
    <section className="container" style={{padding:"65px 0"}}>
      <h2 style={{fontSize:30}}>How NyumbaLink works</h2>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:16,marginTop:20}}>
        {["Search available homes","Review photos and details","Contact the landlord","Arrange a viewing"].map((x,i)=><div className="card" style={{padding:22}} key={x}><b style={{color:"#087f5b"}}>0{i+1}</b><h3>{x}</h3><p className="muted">Find the information you need and make contact through a tracked inquiry.</p></div>)}
      </div>
    </section>
    <section className="container" style={{paddingBottom:65}}>
      <span className="muted">PLATFORM EXPERIENCES</span>
      <h2 style={{fontSize:30,margin:"7px 0 20px"}}>Built for tenants, landlords and operations</h2>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(280px,1fr))",gap:20}}>
        {[
          {title:"Public Marketplace",desc:"Browse verified listings by town, estate and budget.",img:"/images/preview-public.jpg",href:"/properties"},
          {title:"Landlord Portal",desc:"Submit properties, track WhatsApp inquiries and manage promotions.",img:"/images/preview-landlord.jpg",href:"/landlord"},
          {title:"Admin Dashboard",desc:"Approve listings, monitor referrals and reconcile commissions.",img:"/images/preview-admin.jpg",href:"/admin"}
        ].map(item=><Link href={item.href} key={item.title} className="card" style={{display:"block"}}>
          <img src={item.img} alt={item.title} style={{width:"100%",height:190,objectFit:"cover",display:"block",borderBottom:"1px solid #e5eae7"}}/>
          <div style={{padding:18}}><h3 style={{margin:"0 0 6px"}}>{item.title}</h3><p className="muted" style={{margin:0,fontSize:14}}>{item.desc}</p></div>
        </Link>)}
      </div>
    </section>
  </main>;
}
