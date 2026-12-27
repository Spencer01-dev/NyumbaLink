import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";
import SiteChrome from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: "NyumbaLink | Find a place in Meru",
  description: "Discover verified rental properties in Kiirua, Meru and beyond.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>
    <SiteChrome><header style={{background:"white",borderBottom:"1px solid #e5eae7"}}>
      <div className="container" style={{minHeight:72,padding:"10px 0",flexWrap:"wrap",display:"flex",alignItems:"center",justifyContent:"space-between",gap:20}}>
        <Link href="/" style={{fontSize:24,fontWeight:900,color:"#087f5b"}}>NyumbaLink</Link>
        <nav className="site-nav" style={{display:"flex",flexWrap:"wrap",gap:18,alignItems:"center",fontSize:14}}>
          <Link href="/properties">Find a house</Link>
          <Link href="/landlord">Landlords</Link>
          <Link href="/admin">Admin</Link>
          <Link href="/tenant">Tenants</Link>
          <Link className="btn" href="/landlord/register">List property</Link>
        </nav>
      </div>
    </header></SiteChrome>
    {children}
    <SiteChrome><footer style={{marginTop:70,padding:"35px 0",background:"#10271e",color:"white"}}>
      <div className="container" style={{display:"flex",justifyContent:"space-between",gap:20,flexWrap:"wrap"}}>
        <div><strong style={{fontSize:20}}>NyumbaLink</strong><p style={{color:"#c6d5cd"}}>Find a place. Connect with owners. Move with confidence.</p></div>
        <div style={{display:"flex",gap:16,color:"#d9e6df"}}><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link></div>
      </div>
    </footer></SiteChrome>
  </body></html>;
}
