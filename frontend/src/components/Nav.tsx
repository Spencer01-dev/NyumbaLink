import Link from "next/link";
import { Zap } from "lucide-react";
import "./cu.css";
export default function Nav({on}:{on:string}) {
 return <header className="bar"><Link href="/rent" className="logo"><span><Zap size={18}/></span>NYUMBALINK</Link>
  {["Buy","Rent","Development","Compare"].map(x=><Link key={x} className={on===x?"on":""} href={`/${x.toLowerCase()}`}>{x}</Link>)}
  <Link className="right" href="/agencies">For Agencies</Link><Link href="/signin">Sign in</Link><Link className="blue" href="/register">Register</Link></header>;
}
