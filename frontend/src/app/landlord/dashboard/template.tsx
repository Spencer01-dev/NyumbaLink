import RequireSignIn from "@/components/RequireSignIn";

export default function Template({children}:{children:React.ReactNode}){
 return <RequireSignIn>{children}</RequireSignIn>;
}
