import Link from "next/link";
export default function AdminHome(){
 return <main className="container" style={{padding:"55px 0"}}>
  <span className="muted">RESTRICTED AREA</span><h1 style={{fontSize:38}}>NyumbaLink administration</h1>
  <p className="muted">Moderate listings, review landlords and oversee referral operations.</p>
  <div style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:22}}><Link className="btn" href="/admin/dashboard">Open admin dashboard</Link></div>
  <p className="muted" style={{marginTop:18}}>Admin API routes require an active admin role. Protect this interface with Supabase session checks before production.</p>
  <div className="card" style={{marginTop:28,maxWidth:880}}>
    <img src="/images/preview-admin.jpg" alt="NyumbaLink admin dashboard preview" style={{width:"100%",display:"block"}}/>
  </div>
 </main>;
}
