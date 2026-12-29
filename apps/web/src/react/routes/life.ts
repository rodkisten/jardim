import {
  createRoute,
  lazyRouteComponent,
  type AnyRootRoute,
} from "@tanstack/react-router";

export function createLifeRoute<T extends AnyRootRoute>(
  parent: T,
  clientOnly?: boolean,
) {
  return createRoute({
    getParentRoute: () => parent,
    ...(clientOnly ? { ssr: false as const } : {}),
    path: "/life",
    component: lazyRouteComponent(
      () => import("../../features/life/LifePage"),
      "LifePage",
    ),
  });
}
