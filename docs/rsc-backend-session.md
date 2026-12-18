# RSC private backend session negotiation

The lab remains unbound by default. A configured service binding is not evidence of authentication. The capability endpoint checks the existing authenticated activity API with a bounded one-item request and discards its body. It returns only a capability state. Every subsequent private request must still be authenticated by the backend.

Timeline queries remain disabled when the service is configured but the session is rejected or unavailable. Unconfigured previews retain the browser transport. The host-only production cookie must not be copied to a preview origin. A separate authenticated preview session or a same-origin deployment is required before enabling private data. Do not bind the production service merely to make preview smoke tests pass.

This change does not implement login, private SSR hydration, or Dexie reconciliation. Those remain separate migration steps.
