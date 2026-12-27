"use client";
import { use,useEffect,useState } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import Nav from "@/components/Nav";
import { supabase } from "@/lib/supabase";
const titles:Record<string,string>={buy:"Buy",development:"Development",compare:"Compare",agencies:"For Agencies",register:"Register"};
export default function Page({params}:{params:Promise<{menu:string}>}) {
 const {menu}=use(params); const [items,setItems]=useState<any[]>([]); const [msg,setMsg]=useState("");
 useEffect(()=>{if(menu!=="compare")return;(async()=>{try{
  const ids:string[]=JSON.parse(localStorage.getItem("saved")||"[]");
  const all=await (await fetch(`${process.env.NEXT_PUBLIC_API_URL}/properties?limit=100`)).json();
  setItems(all.filter((p:any)=>ids.includes(p.id)))}catch{setMsg("Could not load saved homes.")}})()},[menu]);
 if(!titles[menu])notFound();
 async function register(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);
  if(!supabase){setMsg("Sign-up is not configured.");return}
  const {error}=await supabase.auth.signUp({email:String(f.get("email")),password:String(f.get("password")),options:{data:{full_name:String(f.get("name")),phone:String(f.get("phone")).trim()}}});
  setMsg(error?error.message:"Check your email to confirm your account.")}
 return <div className="cu"><Nav on={titles[menu]}/><main className="page"><h1>{titles[menu]}</h1>
  {menu==="register"?<form onSubmit={register} style={{display:"grid",gap:12,maxWidth:360}}><input name="name" placeholder="Full name" required/><input name="email" type="email" placeholder="Email" required/><input name="phone" type="tel" placeholder="Phone number e.g. 0712345678" minLength={9} required/><input name="password" type="password" placeholder="Password" minLength={8} required/><button className="blue">Register</button></form>
  :menu==="compare"?(items.length?<div className="cards">{items.map(p=><div className="home info" key={p.id}><Link href={`/properties/${p.id}`}>{p.title}</Link><p>KSh {Number(p.monthly_rent).toLocaleString("en-KE")} per month</p><p>{p.bedrooms} bedrooms</p><p>{p.bathrooms} bathrooms</p><p>{p.locations?.county}</p></div>)}</div>:<p>Tap the heart on homes under Rent to compare them here.</p>)
  :menu==="agencies"?<p>Landlords and agencies can list rentals. <Link href="/landlord/properties/new">Add a property</Link></p>:<p>No {menu==="buy"?"homes for sale":"developments"} listed yet.</p>}
  {msg&&<p role="status">{msg}</p>}</main></div>;
}
