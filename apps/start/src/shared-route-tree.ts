import {Route as root} from "./routes/__root__";
import {createGardenRoutes} from "../../web/src/react/route-tree";
// Explicit client-only policy for local-first routes until server data contracts exist.
export function createWorkspaceRouteTree(){return root.addChildren(createGardenRoutes(root,{clientOnly:true}));}
