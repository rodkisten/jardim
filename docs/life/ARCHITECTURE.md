# 🏗️ 5. Arquitetura proposta

```mermaid
flowchart TD
    UI["📱 Life UI"] --> Domain["🧠 Temporal domain"]
    Domain --> Local["💾 Dexie / IndexedDB"]
    Local --> Outbox["📤 Outbox"]
    Outbox --> Auth["🔐 Authenticated sync API"]
    Auth --> Remote["🗄️ Existing persistence"]
    Auth --> Conflict["🔀 Revision / conflict handling"]
    Conflict --> Local
    Import["📷 Authorized imports"] --> Review["🔎 Review inbox"]
    ASR["🎙️ ASR / Orb"] --> Review
    Review --> Domain
```

- Reutilizar D1 e Cloud Sync/Neon conforme auditoria dos contratos; escolher uma fonte remota canônica por entidade, sem dual-write improvisado.
- Dexie v7→v8 é hipótese inicial: confirmar versão atual antes da migration aditiva; preservar dados e testar upgrade de bases antigas.
- Transação local inclui mutação + outbox; idempotency key, revisão otimista, retry com backoff, tombstones e reconciliação explícita.
- Sync em foreground e retomada após reconexão; não depender de Background Sync no Safari.
- Feature flag desligada por padrão; autorização server-side independente da flag.
- Isolar cache, filas, buscas e mídia por usuário; limpar ou bloquear acesso local ao trocar sessão.
- Contrato atual de proprietário fixo do Cloud Sync exige correção/isolamento antes de dados reais.
- Nenhuma publicação no feed, indexação pública ou compartilhamento automático.



[🌻 Índice](README.md) · [Issue mãe](https://github.com/rodkisten/jardim/issues/118)
