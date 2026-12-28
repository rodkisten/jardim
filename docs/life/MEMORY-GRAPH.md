# 🧠 4. Personal Memory Graph

```mermaid
erDiagram
    MEMORY_SEED ||--o{ LIFE_EVENT : originates
    LIFE_EVENT ||--o{ EVENT_PERSON : involves
    PERSON ||--o{ EVENT_PERSON : participates
    LIFE_EVENT ||--o{ EVENT_CHAPTER : belongs
    CHAPTER ||--o{ EVENT_CHAPTER : groups
    LIFE_EVENT ||--o{ EVIDENCE_LINK : supported_by
    MEDIA_ASSET ||--o{ EVIDENCE_LINK : references
    LIFE_EVENT ||--o{ EVENT_REVISION : revises
    LIFE_EVENT ||--o{ EVENT_RELATION : connects
    LIFE_EVENT ||--o{ MUSIC_LINK : evokes
```

Modelo conceitual, nomes físicos sujeitos à auditoria. Todos os registros privados possuem proprietário derivado da sessão, IDs estáveis, revisão, timestamps técnicos e política de exclusão. Vínculos também precisam de autorização por proprietário.

### ⏳ Contrato temporal

| Precisão | Exemplo fictício | Representação |
|---|---|---|
| Dia | 2018-05-12 | data civil |
| Mês | maio de 2018 | intervalo do mês |
| Ano | 2018 | intervalo anual |
| Aproximada | por volta de 2018 | limites explícitos ou desconhecidos |
| Intervalo | 2018–2019 | início/fim |
| Relativa | antes do evento A | referência e relação |
| Desconhecida | sem data | sem posição cronológica inventada |

Separar ocorrência, captura, edição e confirmação. Validar calendário, anos bissextos, limites inclusivos/exclusivos, ordenação estável, ciclos em relações e intervalos inconsistentes. Não converter datas civis em UTC à força. Guardar expressão original, proveniência e confiança qualitativa; não confundir precisão com certeza.



[🌻 Índice](README.md) · [Issue mãe](https://github.com/rodkisten/jardim/issues/118)
