import RequireSignIn from "@/components/RequireSignIn";

const message=encodeURIComponent("Hello, I have added a property on NyumbaLink. Please review and publish it.");

export default function Template({children}:{children:React.ReactNode}){
 return <RequireSignIn>
  <div className="card" style={{padding:16,margin:16}}>
   After saving your property, contact the admin to get it published:{" "}
   <a href="tel:+254706656544"><b>+254706656544</b></a>{" · "}
   <a href={`https://wa.me/254706656544?text=${message}`} target="_blank" rel="noreferrer"><b>WhatsApp</b></a>
  </div>
  {children}
 </RequireSignIn>;
}
