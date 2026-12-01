# Jardim Motion

Foundation: shared CSS duration tokens (40, 80, 150, 250, 350, 400, 500 ms), smooth-out easing, 8px travel. Based on repository transitions-dev and transitions-polish guidance. RouteMotion animates pathname changes only, without keying or remounting the Outlet. Search parameters remain immediate. Native WAAPI is optional; reduced motion disables route movement and cancels an active animation. Shell navigation and explorer receive scoped feedback; empty/error surfaces reveal gently. No new dependency.

Validation pending: build, typecheck, Safari/iPhone, keyboard focus, rapid navigation, reduced motion. Native View Transitions, shared-element transitions, sliding tabs and module-specific motion remain future work. No production validation is claimed.
