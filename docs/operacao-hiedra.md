# Operação Hiedra — Universal Page Engine

## Phase 01: contracts and compatibility

The version-one Page contract is available through
`@rodkisten/jardim-contracts/page-engine`. It defines system, document and custom
pages, JSON-only block props, optional nested composition and layout, and
page-wide unique block identities. No UI, database, or synchronization path consumes
the new contract yet.

The RichDocument adapter projects each top-level node without normalizing or
flattening it. Garden fences retain their entire original node and source, even
when malformed or unsupported. The standalone Garden source adapter keeps the
exact text; schema inspection is advisory. Reverse conversion throws when a
block or layout cannot be represented without loss.

Identity is scoped to a page. Existing valid Garden IDs receive a deterministic
namespace and occurrence suffix; duplicate source IDs are not rewritten.
Legacy nodes without IDs use their initial ordinal. This is a deterministic
initial projection, not cross-revision identity resolution: persist the
projected IDs before editing or reordering. New blocks allocate a UUID once.

The existing Memory, RichDocument and Garden UI contracts remain unchanged.
There is no database migration, route integration, or automatic conversion.
Later phases will introduce the registry, persistence and page canvas.
