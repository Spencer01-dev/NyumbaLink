import Link from "next/link";
import { Home, Plus, Search, ShieldCheck } from "lucide-react";
import "@/app/nl.css";

const menus = {
  landlord: [["/landlord/dashboard","Home",Home],["/landlord/properties/new","Add property",Plus],["/properties","View marketplace",Search]],
  admin: [["/admin/dashboard","Admin dashboard",ShieldCheck],["/properties","View marketplace",Search]],
} as const;

export default function Shell({role,children}:{role:keyof typeof menus;children:React.ReactNode}) {
  return <div className="nl nl-shell">
    <nav className="nl-side"><b>NyumbaLink</b>
      {menus[role].map(([href,label,Icon],i)=><Link key={href} href={href} aria-current={i===0?"page":undefined}><Icon size={18}/>{label}</Link>)}
    </nav>
    <main className="nl-main">{children}</main>
  </div>;
}
