# 🌻 Invisible String & Harmonia

> O Spotify é uma fonte de dados. O Jardim é o dono da memória.

**Status:** 12 widgets Garden implementados (fixtures e contratos); Harmonia II usa o histórico local real do Insights, com atributos acústicos versionados e importação de observações autorizadas. ReccoBeats integrado por fila local opt-in; outros providers pendentes · 11/12/2026

## 🎯 Visão

Transformar músicas em entidades navegáveis, conectadas a reproduções, notas, lugares e memórias. Invisible String é a experiência autobiográfica; Harmonia é o motor de enriquecimento musical. O histórico Spotify já foi importado: reutilizá-lo, sem reimportação obrigatória.

## 🎧 Experiência da faixa

- Rotas internas /music/track/:id, /music/artist/:id, /music/album/:id, /music/playlist/:id e /music.
- Capa, artista, álbum, duração, gêneros, ação secundária de abrir Spotify e criação de nota vinculada.
- Reproduções, tempo efetivamente ouvido, dias distintos, ranking, primeira/última escuta, maior sequência e sessões de repetição.
- Filtros URL: semana, mês, ano, tudo e intervalo personalizado; comparação com período anterior.
- Histograma por hora local, dia da semana, calendário heatmap, série temporal e lista de eventos.
- View Transition API: identidade compartilhada da capa, cor dominante, fallback e reduced motion. Mobile-first, dark graphite, tokens semânticos, sem amarelo fixo.
- Estados de loading, vazio, erro, dados parciais e ausência de permissão.

## 🕸️ Invisible Strings

Conexões diretas: embed, menção explícita, vínculo manual. Indiretas: reprodução durante edição, proximidade temporal, contexto de álbum/artista, semântica de notas quando autorizada. Exibir motivo, evidência, confiança e permitir rejeitar sugestões. Não inferir estado mental pessoal a partir de músicas.

Geografia: somente localização consentida do Jardim correlacionada temporalmente; nunca presumir GPS do Spotify. Mostrar precisão, fonte e desconhecido. Mapas por cidade, filtros e exclusão de dados.

Timeline: agrupar sessões, repetições, notas, fotos e vídeos. Trilha sonora de uma nota; navegação bidirecional; grafo de memórias com relações diretas e inferidas distintas.

## 🧬 Harmonia

| Dimensão       | Atributos                                                                                                                        |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Acústica       | BPM, tonalidade, modo, compasso, loudness, energia, danceability, acousticness, instrumentalness, liveness, speechiness, valence |
| Emocional      | nostalgia, serenidade, euforia, melancolia, tensão, contemplação, romance, esperança                                             |
| Autobiográfica | coescuta, notas, sessões, lugares, eras, anotações pessoais                                                                      |

Mood musical não equivale ao humor do usuário. Valores de diferentes modelos não são necessariamente comparáveis. Não inventar BPM ou substituir ausentes por zero.

### Harmonia II · primeira camada acústica local

A seção Harmonia de Insights é incluída sem redefinir a ordem das seções existentes. O catálogo usa o identificador exato da faixa; não une gravações por semelhança de nomes. As reproduções e durações do histórico permanecem intactas. A migração v3 de `jardim-insights-local` adiciona `acousticFeatures` sem tocar nas tabelas de escutas e checkpoints. Valores de BPM previamente registrados e atributos conhecidos no registro cultural Spotify aparecem com sua procedência.

Importação local: envelope JSON `{"format":"jardim-harmonia","version":1,"features":[...]}`, até 5.000 observações por lote e 4 MiB por arquivo. Cada observação contém `trackId`, `dimension`, `value`, `provider`, `method`, `observedAt` ISO e `model` opcional. O editor distribui um exemplo; substituir os valores pela medição autorizada. Identidades inexistentes não são associadas por texto. A chave inclui dimensão, provider, método e modelo; replays e observações antigas não substituem valores mais recentes. Conflitos com o mesmo instante são preservados sem sobrescrever o valor atual. Observações de diferentes fontes coexistem e a edição manual tem precedência de apresentação.

A proximidade acústica utiliza no mínimo três entre oito atributos comparáveis (BPM e sete descritores normalizados); um modelo desconhecido não entra no cálculo. Por dimensão, escolhe uma observação de mesma fonte, método e versão para ambas as faixas; aplica distância relativa de BPM ou distância absoluta em escala 0–1. A média é exibida com os atributos e fontes utilizados. Tonalidade, modo e loudness são apresentados, mas não usados na pontuação. Ausência não equivale a zero, e uma pontuação não representa uma análise de áudio ou estado mental.

A camada local não transfere notas e não analisa streams protegidos.

### Harmonia III · fila ReccoBeats

O endpoint oficial `GET /v1/audio-features?ids=...` foi testado em 11/12/2026 com uma única faixa pública: HTTP 200, objeto `content`, identificador em `href` e onze descritores numéricos. Os [termos](https://reccobeats.com/docs/documentation/terms-of-service) permitem uso pessoal/comercial gratuito e distinguem métricas próprias de metadados Spotify; o gateway usa só métricas, não importa metadados Spotify do provedor. Os [limites](https://reccobeats.com/docs/documentation/rate-limiting) não divulgam quota numérica e orientam respeito ao Retry-After. Cobertura do catálogo pessoal ainda não medida.

O fluxo em Insights → Música → Harmonia exige ativação explícita por dispositivo. O Worker, já protegido por sessão e origem, aceita somente 1–10 IDs Spotify válidos no corpo POST, consulta exclusivamente o endpoint oficial (sem redirects) com timeout e resposta limitada e normaliza atributos pelo URL exato retornado; nunca usa a posição na resposta ou o UUID ReccoBeats para adivinhar a associação. Envia IDs públicos, ordenados por frequência local de escutas, mas não envia contagens, horários, notas, álbuns, credenciais ou arquivos de áudio. A versão do modelo é desconhecida, por isso as observações não entram no cálculo de similaridade que exige versão compatível.

Dexie v4 adiciona fila e estado de execução sem tocar em escutas, checkpoints ou observações. As faixas únicas são priorizadas pela quantidade de reproduções observadas. Uma concessão transacional de 45 segundos coordena abas no mesmo navegador; observações e resultado da fila são gravados na mesma transação. No mínimo cinco segundos entre lotes; falhas transitórias respeitam Retry-After e backoff exponencial de 60, 120 e 240 segundos, com limite de três tentativas por faixa. HTTP 401/403 do Jardim ou recusa não transitória do provider pausa o motor. Ausência confirmada fica como sem dados; falhas podem ser recolocadas na fila manualmente, sem ignorar cooldown. Pausar impede novos lotes, mas permite concluir o lote em voo. Ao excluir escutas, uma faixa ausente do histórico deixa de ser elegível antes do envio.

O processamento retoma automaticamente enquanto a seção está montada, visível e online; não há tarefa oculta de background, cron, serviço pago nem novo segredo. A consulta real autenticada em produção depende de ativação pelo usuário; a fila não sincroniza entre dispositivos. A validação inclui mock do gateway e migração/concorrência Dexie.

### 🔌 Providers

| Fonte                                             | Papel                               | Condição                                                          |
| ------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------- |
| [ReccoBeats](https://reccobeats.com/)             | Atributos acústicos via fila opt-in | API pública confirmada; cobertura pessoal pendente                |
| [MusicBrainz](https://musicbrainz.org/)           | Identidade, ISRC, MBID, metadados   | Respeitar rate limit e licença                                    |
| [Last.fm](https://www.last.fm/api)                | Tags e similaridade                 | Verificar termos e credenciais                                    |
| [AcousticBrainz](https://acousticbrainz.org/data) | Dataset histórico                   | Coleta encerrada; cobertura limitada                              |
| [Essentia](https://essentia.upf.edu/)             | Análise própria na VPS              | Apenas áudio autorizado; verificar licenças de biblioteca/modelos |

Spotify restringe endpoints de audio features, analysis e recommendations; verificar permissões atuais da aplicação. Não baixar streams protegidos, nem usar conteúdo Spotify para treinamento de IA. Avaliar termos de cada fonte antes de processamento, embeddings ou persistência.

Essentia: RhythmExtractor, KeyExtractor, loudness, MFCC, modelos Discogs-EffNet/MusiCNN e classificadores de mood/dança quando disponíveis e licenciados. Chromaprint para identificação. FFmpeg para entrada autorizada. Modelos locais opcionais, sem LLM obrigatória.

### 🏗️ Arquitetura proposta

```mermaid
flowchart TD
  A[Histórico existente] --> B[Catálogo normalizado]
  B --> C[Enrichment queue]
  C --> D[Provider registry]
  D --> E[ReccoBeats]
  D --> F[MusicBrainz / Last.fm]
  D --> G[Essentia VPS opcional]
  E --> H[Feature store]
  F --> H
  G --> H
  H --> I[Music API]
  A --> I
  J[Notas e contexto autorizado] --> I
  I --> K[Music Observatory]
```

Reutilizar arquitetura existente após auditoria: React 19, TanStack Router/Query, Dexie, shadcn/ui, Tailwind v4, Cloudflare + VPS. D1/Queues/Vectorize são candidatos, não dependências confirmadas. Sem GCP. Componentes pequenos, lazy loading, contratos tipados, sem duplicar integração existente.

Entidades propostas: MusicTrack, MusicArtist, MusicAlbum, MusicPlaylist, ListeningEvent, ListeningSession, MusicAudioFeatures, MusicRelation, MusicNoteRelation, MusicLocation, MusicEra, MusicAnnotation, MusicImportJob.

```ts
interface MusicFeature<T> {
  value: T;
  provider: string;
  method: "analysis" | "catalog" | "inference" | "manual";
  confidence?: number;
  modelVersion?: string;
  updatedAt: string;
}
```

Registry por capability, limites, timeout, retry com jitter, circuit breaker, fallback e proveniência por atributo. Matching Spotify ID, ISRC, MBID; fallback por título/artista/duração com confiança e revisão de ambiguidades (live/remaster/version). Preservar observações conflitantes e overrides manuais.

Backfill incremental por faixa única, priorizar favoritas; checkpoint, idempotência, dedup, cancelamento, retry limitado e dead letter. Métricas de cobertura por atributo/provedor, custo e falhas. Nenhuma chamada externa em render. Não enviar notas privadas a providers musicais.

## 📊 Music Observatory

Dashboard por período: plays, minutos, faixas, artistas, álbuns, gêneros, ranking, heatmap, eras, descoberta e sessões. Mood Explorer: valência × ativação, filtros e seleção de faixa; Mood Timeline: energia/valência ao longo do dia com cobertura explícita. DNA radar, barras e BPM; similaridade acústica, harmônica, por tags, coescuta e memórias, com razões explicáveis. Busca combinável por BPM, energia, gênero, mood, data, local, artista e notas; embeddings opcionais somente sobre dados autorizados.

### ✨ Experiências adicionais

| Recurso                          | Resultado                                      |
| -------------------------------- | ---------------------------------------------- |
| Music Time Machine / On This Day | Reviver trilha sonora de uma data              |
| Daily Replay / Jardim Wrapped    | Retrospectivas diária, semanal, mensal e anual |
| Album Journey                    | Progresso na discografia                       |
| Forgotten Songs / Obsessions     | Redescobertas e períodos de repetição          |
| Musical Eras / Music DNA         | Evolução de hábitos e gosto                    |
| Listening Graph                  | Transições entre faixas                        |
| Discovery Timeline               | Primeira escuta observada                      |
| Music Annotations                | Notas pessoais por timestamp                   |
| Memory Soundtrack                | Fotos, vídeos e músicas do período             |
| Listening Rituals                | Padrões de escuta por rotina                   |
| Musical Constellations           | Grafo navegável                                |
| Semantic Search                  | Busca por descrição e lembranças               |

## 🌱 Garden UI

Reutilizar schema e registry existentes; auditar antes de criar novos widgets. Propostas: MusicTrackCard, MusicStatsGrid, ListeningHeatmap, ListeningHistory, MusicDNA, MoodScatter, MoodTimeline, MusicRelations, MusicLocationMap, MusicSessionTimeline, MusicTopAlbums, MusicEnrichmentProgress. Componentes editáveis no Tiptap, lazy e reutilizáveis em notas; dados reais via IDs e filtros, não snapshots fictícios por padrão. Fixtures de demonstração claramente rotuladas.

## 📐 Métricas e privacidade

ListeningEvent é fonte de verdade. Distinguir eventos observados, plays qualificados e tempo ouvido; documentar limiar e cobertura, não estimar duração integral quando desconhecida. Intervalos semiabertos, UTC armazenado e timezone selecionável; semanas ISO, DST, dedup sem colapsar repetições legítimas. Escopos por usuário, autorização em cada endpoint, logs sem tokens/coord. Exportação/exclusão e consentimento granular. Migrações aditivas, feature flag, rollback sem apagar histórico.

## 🚀 Roadmap e critérios de aceite

- [ ] F0: inventário de código, schema, histórico, permissões e Garden registry; amostra estratificada de catálogo e teste de cobertura/licença/quotas ReccoBeats.
- [ ] F1: registry, identidade, feature store e backfill idempotente; mocks, retries, métricas, sem reimportar histórico.
- [ ] F2: Track Detail, agregações, filtros URL, transições e navegação interna; testes de timezone, ausência de dados e acessibilidade.
- [ ] F3: Invisible Strings, notas, sessões, localização consentida e timeline; explicabilidade e rejeição de relações.
- [ ] F4: Observatory, artistas, álbuns, playlists, heatmaps e retrospectivas.
- [ ] F5: mood, similaridade, busca, providers adicionais e Essentia opcional após validação de recursos/licenças.
- [ ] F6: Garden widgets, Wrapped, eras, anotações e polish.

Validação: testes unitários Vitest, integração com fixtures, isolamento de usuário, migração/rollback, typecheck na VPS, build e smoke test mobile. Lint conforme política vigente. Sem deploy/merge automático desta proposta. Custos, cobertura, permissões e schema real ainda não verificados.

**Próximo passo:** F0 antes de alterar runtime ou banco.
