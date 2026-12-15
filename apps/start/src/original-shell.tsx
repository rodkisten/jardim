import {lazy,Suspense,useEffect,useState} from "react";
const Shell=lazy(()=>import("../../web/src/app/Shell").then(m=>({default:m.Shell})));
export function OriginalShell({children}:{children:import("react").ReactNode}){
 const [mounted,setMounted]=useState(false);
 useEffect(()=>setMounted(true),[]);
 return mounted?<Suspense fallback={<Loading/>}><Shell enableBrowserServices={false}>{children}</Shell></Suspense>:<Loading/>;
}
function Loading(){return <main aria-busy="true" className="mx-auto max-w-3xl space-y-4 p-4"><div className="h-12 animate-pulse rounded-2xl bg-muted"/><div className="h-48 animate-pulse rounded-3xl bg-muted"/></main>}
