# Rodlog overview

Workspace imports: @rodkisten/girassol/overview and @rodkisten/jardim-contracts/overview.

For external consumers run `node scripts/pack-overview.mjs` from Jardim. The tarball in dist/overview contains the canonical React sources and Zod schema, without workspace-relative dependencies. Install the tarball in the consumer and import OverviewWidget from @rodkisten/girassol-overview and OverviewPayload from @rodkisten/girassol-overview/schema. React is a peer dependency; Zod is a package dependency so consumers may retain their own major version. Include the installed package src directory in Tailwind v4 scanning using @source and provide semantic theme tokens. The package is source-based and requires a TypeScript-capable bundler. No registry publication is performed.
