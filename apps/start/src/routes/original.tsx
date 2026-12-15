import {createFileRoute} from "@tanstack/react-router";
import {lazy,Suspense} from "react";
import {OriginalShell} from "../original-shell";
const Home=lazy(()=>import("../../../web/src/features/home/pages/Home").then(m=>({default:m.Home})));
export const Route=createFileRoute("/original")({component:OriginalHome});
function OriginalHome(){return <OriginalShell><Suspense fallback={<div aria-busy="true" className="h-48 animate-pulse rounded-3xl bg-muted"/>}><Home/></Suspense></OriginalShell>}
