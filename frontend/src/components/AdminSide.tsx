import Link from "next/link";
import { House,LayoutGrid,UserRound,Users,Inbox,Phone,Target,DollarSign,GraduationCap,Contact,ChevronRight,Search,Filter,Clover,Languages,Sun,Bell,KeyRound,Tag,Building2,Plus } from "lucide-react";
import "@/app/admin/dashboard/admin.css";
const menu=[["Admin Dashboard",House],["User Dashboard",LayoutGrid],["Users",UserRound],["Clients",Users],["Orders",Inbox],["Calls",Phone],["Marketing",Target],["Accounting",DollarSign],["Knowledge Base",GraduationCap],["HRM",Contact]] as const;
const slug=(l:string)=>l==="Home"||l==="Admin Dashboard"?"dashboard":l.toLowerCase().replace(/ /g,"-");
export default function AdminSide({on}:{on:string}) {
 return <aside><b>NyumbaLink</b>{menu.map(([label,Icon])=><Link key={label} href={`/admin/${slug(label)}`} className={on===label?"on":""}><Icon size={20}/>{label}</Link>)}</aside>;
}
