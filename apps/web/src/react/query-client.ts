import { QueryClient } from '@tanstack/react-query';
export const queryClient = new QueryClient();
export type RouterContext = { queryClient: QueryClient };
