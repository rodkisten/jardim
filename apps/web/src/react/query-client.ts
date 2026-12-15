import { QueryClient } from "@tanstack/react-query";
export function createGardenQueryClient() { return new QueryClient(); }
// Legacy SPA singleton; Start must use the factory per router/request.
export const queryClient = createGardenQueryClient();
export type RouterContext = { queryClient: QueryClient };
