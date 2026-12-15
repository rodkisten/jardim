import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { renderServerComponent } from "@tanstack/react-start/rsc";
import { GardenReading } from "../garden-reading";
import { LabShell } from "../lab-shell";
const loadReading=createServerFn({method:"GET"}).handler(async()=>({Reading:await renderServerComponent(<GardenReading/>)}));
export const Route=createFileRoute("/alexandria")({loader:()=>loadReading(),component:Page});
function Page(){const {Reading}=Route.useLoaderData();return <LabShell><h1 className="font-serif text-4xl">Alexandria</h1>{Reading}</LabShell>;}
