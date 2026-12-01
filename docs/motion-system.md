# Jardim Motion

Foundation: shared CSS duration tokens (40, 80, 150, 250, 350, 400, 500 ms), smooth-out easing, 8px travel. Based on repository transitions-dev and transitions-polish guidance. RouteMotion animates pathname changes only, without keying or remounting the Outlet. Search parameters remain immediate. Native WAAPI is optional; reduced motion disables route movement and cancels an active animation. Shell navigation and explorer receive scoped feedback; empty/error surfaces reveal gently. No new dependency.

Validation pending: build, typecheck, Safari/iPhone, keyboard focus, rapid navigation, reduced motion. Native View Transitions, shared-element transitions, sliding tabs and module-specific motion remain future work. No production validation is claimed.

## Shared primitives

Radix tabs now use a decorative measured sliding indicator for the default variant, including vertical orientation. Radix remains responsible for selection and keyboard behavior. Line tabs retain their original appearance. Accordion uses Radix measured content height and shared timing so exit presence is preserved. Reduced motion disables both transitions. Browser verification remains pending.

## Feedback

Herbarium draft favorite uses a pressed button with a semantic heart pop. Save feedback follows the successful mutation, not the click. Shared skeletons use a reduced-motion-aware pulse. Full content crossfade remains pending.

## Module profiles

Path-derived motion profiles vary entry duration and distance only. Astro 350ms/12px, Faith 350ms/4px, Diary and memory detail 250ms/8px, Herbarium 250ms/4px, Insights 150ms/6px, default 250ms/8px. Insights is intentionally shared across its tabs; search changes never trigger route motion. No additional router state. Reduced motion remains authoritative.

## Native navigation

Primary navigation links opt into TanStack Router viewTransition only for different pathnames, supported browsers and normal motion preferences. The shell snapshot is static and the route snapshot crossfades. WAAPI skips when an active native transition is detected. Other links and history navigation retain the existing fallback. Shared element naming and browser validation remain pending.

## Memory title continuity

Card title links and the explicit timeline return opt into native transitions. Encoded memory IDs identify shared titles. Duplicate visible instances of the same memory can cause the browser to skip the native transition; no navigation depends on its success. Loading details use SurfaceLoading. Browser verification remains pending.

## Loading and command overlay

SurfaceReveal retains a decorative placeholder for 400ms while real content fades in, with a 2px cross-blur. Memory detail is the first consumer. Content determines layout; height changes are not animated. Native command dialog uses discrete display/overlay transitions where supported and entry-only fallback otherwise. Reduced motion disables effects. RouteMotion guards unsupported active-view-transition selectors. Browser and typecheck verification pending.
