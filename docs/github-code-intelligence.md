# Jardim Code Intelligence

## Architecture

Oxc remains local and requires no GitHub requests.

Orb is the preferred future remote intelligence provider.
Do not expose Orb credentials to the browser.

## Verified Orb contract

Inspected revision:
398e9965418bbee9ff06ce1a32bfbd3ed95b9574

POST /v1/files/index
POST /v1/files/context
POST /v1/files/history
POST /v1/files/impact
POST /v1/files/dependencies
POST /v1/files/dependents
POST /v1/files/tests
POST /v1/files/related

GET /v1/github/gateway/metrics

File queries accept repository, path, ref, page, limit
and depth. Index queries accept repository and ref.

Use immutable full commit SHAs for revision identity.

## Authentication

Orb verifies Cloudflare Access identity.
GitHub credentials remain inside Orb.

Before enabling integration, verify the service identity,
repository authorization and private repository isolation.

## Rate limits

GraphQL Gateway has memory and D1 caching.
Git object caching and request deduplication also exist.

REST repository reads detect rate-limit responses.
A comprehensive shared cooldown is not yet established.

Never fall back to direct GitHub requests on HTTP 429.
Suspend speculative requests under quota pressure.

## Semantic intelligence

Orb has compiler-backed symbol references, dependency
analysis and relationship indexing.

Dedicated symbol-reference HTTP operations still need
contract verification or implementation.

## Rollout

1. Verify authenticated service-to-service connectivity.
2. Verify response schemas and static index readiness.
3. Add a server-only adapter with bounded concurrency.
4. Enable related files and dependencies behind a flag.
5. Add impact and symbol navigation.
6. Migrate eligible GitHub reads to shared caching.

Integration is disabled until these gates are satisfied.
