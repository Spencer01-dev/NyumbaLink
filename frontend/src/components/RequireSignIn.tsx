"use client";
import { useEffect,useState,type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

// Shows the page only to signed-in users; everyone else goes to sign in.
export default function RequireSignIn({children}:{children:ReactNode}){
 const router=useRouter(); const [ok,setOk]=useState(false);
 useEffect(()=>{
  if(!supabase){router.replace("/landlord/register");return}
  const {data}=supabase.auth.onAuthStateChange((_e,session)=>{
   setOk(!!session); if(!session)router.replace("/landlord/register");
  });
  return()=>data.subscription.unsubscribe();
 },[router]);
 return ok?<>{children}</>:null;
}
