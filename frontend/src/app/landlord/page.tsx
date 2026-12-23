import Link from "next/link";
export default function LandlordHome() {
 return <main className="container" style={{padding:"55px 0"}}>
  <span className="muted">LANDLORD CENTRE</span><h1 style={{fontSize:38}}>List your property on NyumbaLink</h1>
  <p className="muted" style={{maxWidth:650,lineHeight:1.7}}>Create a listing, receive tenant inquiries and track referrals. Standard property listings are free.</p>
  <div style={{display:"flex",gap:12,flexWrap:"wrap",marginTop:25}}><Link className="btn" href="/landlord/register">Sign in or sign up</Link><Link className="btn secondary" href="/landlord/dashboard">Open dashboard</Link></div>
  <div className="card" style={{marginTop:30,maxWidth:880}}>
    <img src="/images/preview-landlord.jpg" alt="NyumbaLink landlord portal preview" style={{width:"100%",display:"block"}}/>
  </div>
 </main>;
}
