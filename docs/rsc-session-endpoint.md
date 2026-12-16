# Dedicated session probe

GET /v2/auth/session validates the existing hashed session against D1 and returns only authenticated: true (200) or false (401). Both responses are private, no-store and vary by Cookie. Start requires explicit true rather than accepting arbitrary successful responses. Deploy the compatible API before enabling the service binding; older backends fail closed. Preview login and cache revocation are separate work.
