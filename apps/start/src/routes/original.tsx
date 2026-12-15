import {createFileRoute} from "@tanstack/react-router";
import {OriginalShell} from "../original-shell";
import {HomeHeroSurface} from "../../../web/src/features/home/components/HomeHeroSurface";
export const Route=createFileRoute("/original")({component:OriginalHome});
function OriginalHome(){return <OriginalShell><HomeHeroSurface now={new Date()}/><p className="mt-4 text-sm text-muted-foreground">Preview isolado do Shell original. Serviços privados desativados.</p></OriginalShell>}
