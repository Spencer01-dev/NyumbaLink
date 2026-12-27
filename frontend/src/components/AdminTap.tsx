"use client";
import { useRouter } from "next/navigation";

// Double tap the name to open the admin sign-in.
export default function AdminTap(){
 const router=useRouter();
 return <strong onDoubleClick={()=>router.push("/manage-b50e47aa022d")} style={{fontSize:20,userSelect:"none",touchAction:"manipulation"}}>NyumbaLink</strong>;
}
