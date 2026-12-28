# 🗺️ Roadmap

| Epic | Entrega | Issue | Estado |
|---|---|---|---|
| LIFE.00 | Discovery & ADRs | [#119](https://github.com/rodkisten/jardim/issues/119) | Planejado |
| LIFE.01 | Foundation & Timeline | [#120](https://github.com/rodkisten/jardim/issues/120) | Planejado |
| LIFE.02 | Timeline avançada | [#121](https://github.com/rodkisten/jardim/issues/121) | Planejado |
| LIFE.03 | Memory Graph | [#122](https://github.com/rodkisten/jardim/issues/122) | Planejado |
| LIFE.04 | Media & Evidence | [#123](https://github.com/rodkisten/jardim/issues/123) | Planejado |
| LIFE.05 | Narrator Studio | [#124](https://github.com/rodkisten/jardim/issues/124) | Planejado |
| LIFE.06 | Memory Intelligence | [#125](https://github.com/rodkisten/jardim/issues/125) | Planejado |
| LIFE.07 | Source Integrations | [#126](https://github.com/rodkisten/jardim/issues/126) | Planejado |
| LIFE.08 | Temporal Reconciliation | [#127](https://github.com/rodkisten/jardim/issues/127) | Planejado |
| LIFE.09 | Soundtrack | [#128](https://github.com/rodkisten/jardim/issues/128) | Planejado |
| LIFE.10 | Memory Explorer | [#129](https://github.com/rodkisten/jardim/issues/129) | Planejado |
| LIFE.11 | Autobiografia & Export | [#130](https://github.com/rodkisten/jardim/issues/130) | Planejado |
| LIFE.12 | Hardening & Release | [#131](https://github.com/rodkisten/jardim/issues/131) | Planejado |

```mermaid
flowchart LR
 A[Discovery] --> B[Foundation]
 B --> C[Graph]
 B --> D[Media]
 B --> E[Narrator]
 C --> F[Intelligence]
 E --> F
 D --> G[Imports]
 F --> H[Reconciliation]
 G --> H
 D --> I[Soundtrack]
 H --> J[Explorer]
 I --> K[Autobiography]
 H --> K
 J --> L[Release gate]
 K --> L
```
