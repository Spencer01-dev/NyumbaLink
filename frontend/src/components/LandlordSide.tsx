import Link from "next/link";
import { Clover,ArrowLeft,House,CreditCard,Wrench,Inbox,Building2,Users,Receipt,CircleDollarSign,Percent,BarChart3 } from "lucide-react";
import "@/app/landlord/dashboard/landlord.css";
const groups=[
 ["MENU",[["Home",House],["Payments",CreditCard],["Maintenance",Wrench],["Inbox",Inbox]]],
 ["DATA",[["Properties",Building2],["Tenants",Users],["Transactions",Receipt],["Finance",CircleDollarSign],["Commissions",Percent],["Reports",BarChart3]]],
] as const;
const slug=(l:string)=>l==="Home"||l==="Admin Dashboard"?"dashboard":l.toLowerCase().replace(/ /g,"-");
export default function LandlordSide({on,toggle}:{on:string;toggle:()=>void}) {
 return <aside><div className="brand"><Clover className="mark"/><b>NyumbaLink</b><button aria-label="Collapse menu" onClick={toggle}><ArrowLeft size={14}/></button></div>{groups.map(([title,list])=><nav key={title}><h3>{title}</h3>{list.map(([label,Icon])=><Link key={label} href={`/landlord/${slug(label)}`} className={on===label?"on":""}><span className="ic"><Icon size={16}/></span><em>{label}</em></Link>)}</nav>)}</aside>;
}
