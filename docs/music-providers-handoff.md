# Music Providers — handoff (2026-11-30)

## Estado entregue

- Spotify: OAuth PKCE existente, renovação de token no Worker, metadados e GET /v2/spotify/history.
- Last.fm: GET /v2/lastfm/history autenticado, configuração LASTFM_API_KEY e LASTFM_USERNAME no Worker, janela from/to e paginação.
- MusicBrainz: enriquecimento por ISRC preservado.
- Essentia: planejado, não implementado.
- Importação Spotify ZIP/JSON e registros manuais permanecem disponíveis.
- Normalização Zod, IDs estáveis por provider, ingestão Dexie transacional e replay-safe.
- Reconciliação Spotify ZIP/API por track ID e timestamp exato, preferência pelo export; registros originais preservados.
- Dexie v2: syncCheckpoints, cursor, complete, updatedAt, lastRecentAt, backfillTo, recentWatermark.
- Recent sync e backfill separados; cinco páginas por execução, timeout 60s, proteção contra cursor repetido.
- MusicProviderCenter: status via TanStack Query, seleção via TanStack Router, checkpoints via Dexie.
- Deep link: https://jardim.migos.club/#/insights?tab=music&provider=spotify

## Arquivos principais

- apps/api/src/integrations.ts, index.ts
- apps/web/src/utils/music-providers.ts, music-reconciliation.ts, music-sync.ts, music-insights-local.ts, spotify-history.ts
- apps/web/src/components/MusicProviderCenter.tsx, MusicInsights.tsx, MusicExplorer.tsx
- apps/web/src/react/router.tsx
- docs/music-providers.md, docs/router-architecture.md

## Commits de referência

- 16dd113: registry e adapters
- ef9ca10: restauração de enrichment e ingestão replay-safe
- d53d3b4: Spotify history bridge
- acb0824: reconciliação exata
- cedd63d: Last.fm e paginação
- a82a042: checkpoints
- 9d5f4ab: janelas e watermarks
- bb0095a: central URL-first e correção TS2345

## Verificação no momento do handoff

HEAD antes deste documento: bb0095a3e9a86116a0fc024ec09dc1944fbea52f

- 🌱 Jardim · main · push: completed/success — https://github.com/rodkisten/jardim/actions/runs/46477716518
- 🚀 Jardim · main · push: completed/success — https://github.com/rodkisten/jardim/actions/runs/46477716687

## Pendências e critérios de retomada

1. Validar credenciais reais Spotify e Last.fm; não há confirmação de sincronização autenticada ponta a ponta.
2. Reconciliação entre providers: timestamps podem representar momentos distintos; não fundir ambiguidades automaticamente.
3. Catch-up persistente para backlog maior que cinco páginas; watermark não deve avançar sobre lacunas.
4. Sincronização periódica, coordenação entre abas e reset de backfill acessível na interface.
5. Testes de paginação, falhas parciais, migração Dexie e navegação direta/back/forward.
6. Essentia WASM somente para áudio local autorizado; não baixar streams Spotify nem inventar BPM.
7. Revisar status visual e configuração de integrações; não expor credenciais na URL.
8. Spotify API não substitui export completo. Last.fm pode receber scrobbles atrasados; janela fixa não garante snapshot imutável.

## Decisão

Iniciativa pausada neste ponto a pedido do usuário. Não iniciar novas funcionalidades musicais sem retomada explícita. Manter arquitetura URL-first, Dexie para persistência e Worker para segredos.
