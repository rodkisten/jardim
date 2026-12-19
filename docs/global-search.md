# Pesquisa global do Jardim

> Referência técnica da implementação integrada pelo [PR #109](https://github.com/rodkisten/jardim/pull/109), commit `c8306e8`, em 19/12/2026. Este documento descreve comportamento existente, invariantes e lacunas; não é um roadmap apresentado como entregue.

## 1. Contexto e escopo

A pesquisa global já combinava publicações e OCR. O acervo Scriptorium tinha pesquisa própria, mas não estava conectado ao agregador global: nem os livros de Alexandria nem a Bíblia eram recuperados pelo fluxo compartilhado entre `/search` e Jardim Command. Solucionamos a integração reutilizando o índice existente, sem copiar o corpus para o navegador, criar outra tabela de livros ou reimportar edições.

| Fonte       | Unidade de resultado                       | Armazenamento                          |
| ----------- | ------------------------------------------ | -------------------------------------- |
| Publicações | Memória (`memoryId`)                       | D1 FTS5 + memória local                |
| Imagens     | Anexo (`mediaId`)                          | D1 FTS5 de OCR + OCR local             |
| Alexandria  | Unidade (`unitId`, `editionId`, `ordinal`) | Scriptorium D1, obra não bíblica       |
| Bíblia      | Unidade com alvo canônico opcional         | Scriptorium D1 e índice de referências |

Alexandria é a categoria de interface para qualquer `scriptorium_works.kind` diferente de `bible` (inclui `book`, `catechism`, `document`). Busca semântica (Oracle), navegação, áudio e outros módulos não são automaticamente fontes de `/v2/search`. A busca semântica de memórias, quando habilitada, é um componente independente da página.

## 2. Arquitetura e fluxo

```mermaid
flowchart TD
  Page[Busca completa /search] --> Hook[useCloudOcrSearch]
  Command[Jardim Command] --> Hook
  Hook --> API[GET /v2/search]
  API --> Pub[searchPublications]
  API --> OCR[searchImageOcr]
  API --> Lib[searchLibrary]
  Pub --> PFTS[(publication_search)]
  OCR --> IFTS[(image_ocr_search)]
  Lib --> Ref[Referência canônica]
  Lib --> FTS[FTS por coleção]
  Lib --> Catalog[Títulos e edições]
  Ref --> S[(Scriptorium D1)]
  FTS --> S
  Catalog --> S
  Pub --> Fusion[Fusão por posição]
  OCR --> Fusion
  Lib --> Fusion
  Fusion --> Hook
  Local[Memórias e OCR locais] --> Page
  Local --> Command
  Hook --> Page
  Hook --> Command
```

1. A rota armazena consulta e filtros na URL; a paleta extrai diretivas de sua própria query.
2. O hook remoto aplica debounce e envia a consulta autenticada ao Worker.
3. O endpoint executa três fontes independentes em paralelo com `Promise.allSettled`.
4. A fonte acervo tenta referência canônica antes de pesquisar títulos e texto.
5. O servidor intercala resultados ordenados sem misturar escalas brutas de BM25.
6. O cliente valida o payload, relaciona IDs a memórias locais e preserva resultados do acervo separadamente.
7. A interface agrupa resultados, destaca termos e encaminha ao leitor correto com a edição preservada.

## 3. Persistência e indexação

### 3.1. Scriptorium

A migração [0103_scriptorium.sql](../infra/cloudflare/migrations/0103_scriptorium.sql) define:

- `scriptorium_works`: identidade da obra, proprietário, título e tipo.
- `scriptorium_editions`: edição imutável, obra, idioma, label, SHA-256 do original e chave privada no R2; unicidade de `(owner_id, source_sha256)`.
- `scriptorium_units`: unidade textual, edição, referência editorial, ordinal, corpo original e página opcional; unicidade de `(edition_id, ordinal)`.
- `scriptorium_search`: tabela virtual FTS5 external-content, com `reference` e `body`, `content='scriptorium_units'`, `content_rowid='id'` e tokenizer `unicode61 remove_diacritics 2`.
- `scriptorium_annotations`: destaques, bookmarks e notas ligados à unidade e ao proprietário; não integra o índice de conteúdo.

```mermaid
erDiagram
  SCRIPTORIUM_WORKS ||--o{ SCRIPTORIUM_EDITIONS : possui
  SCRIPTORIUM_EDITIONS ||--o{ SCRIPTORIUM_UNITS : contem
  SCRIPTORIUM_EDITIONS ||--o{ SCRIPTORIUM_BIBLE_REFERENCES : indexa
  SCRIPTORIUM_BIBLE_REFERENCES ||--o{ SCRIPTORIUM_BIBLE_SPANS : possui
  SCRIPTORIUM_UNITS ||--o{ SCRIPTORIUM_BIBLE_SPANS : ancora
  SCRIPTORIUM_UNITS ||--o{ SCRIPTORIUM_ANNOTATIONS : ancora
```

Os triggers `scriptorium_units_ai`, `_ad` e `_au` atualizam o FTS em inserções, exclusões e alterações. A unidade continua sendo fonte de verdade; a tabela virtual usa seu ID como rowid. O índice não contém título da obra, label da edição ou autor como campos independentes.

[scriptorium-import.ts](../apps/api/src/scriptorium-import.ts) registra edições por SHA-256, com original privado no namespace `scriptorium/<owner>/<sha256>`. A importação recebe até 50 unidades por lote, valida referência (até 256 caracteres), ordinal inteiro não negativo, corpo não vazio (até 32.000 caracteres), página opcional positiva e ordinais únicos no lote. A edição precisa pertencer ao proprietário. A escrita usa `ON CONFLICT(edition_id,ordinal) DO NOTHING`: repetir um lote não reordena nem substitui unidades existentes. Os triggers mantêm o FTS em sincronia com os registros inseridos. A pesquisa não altera anotações, offsets ou originais.

### 3.2. Índice canônico da Bíblia

[0104_scriptorium_bible_index.sql](../infra/cloudflare/migrations/0104_scriptorium_bible_index.sql) separa a organização canônica do texto importado:

- `scriptorium_bible_references`: `owner_id`, `edition_id`, livro, capítulo, versículo, parte opcional e status (`candidate`, `verified`, `ambiguous`).
- `scriptorium_bible_spans`: uma referência pode apontar a vários recortes de unidades, com `sequence`, `start_offset` e `end_offset`; o intervalo é aplicado ao texto original.
- Índices `scriptorium_bible_lookup` e `scriptorium_bible_span_unit` apoiam consultas por referência e por unidade.

Uma página/capítulo importado pode abranger vários versículos, e um versículo pode atravessar mais de um recorte. Um alvo canônico só é devolvido se a referência elegível corresponder ao texto ou à consulta explícita. A pesquisa exclui referências `ambiguous`; `candidate` é utilizável, mas não equivale a revisão editorial.

### 3.3. Publicações e OCR

- [0108_publication_search.sql](../infra/cloudflare/migrations/0108_publication_search.sql): FTS5 de `title`, `body`, `tags`, com `memory_id UNINDEXED`, remoção de diacríticos e índices de prefixos 2, 3 e 4. A migração inicial inclui backfill de memórias existentes; triggers refletem alterações e remoções.
- [0107_image_ocr.sql](../infra/cloudflare/migrations/0107_image_ocr.sql): resultados OCR com texto original e normalizado, jobs deduplicados por `(sha256, profile)`, referências de mídia e FTS5 de `normalized_text`. Triggers mantêm o índice derivado ao inserir/excluir resultados.
- [0110_image_ocr_backfill.sql](../infra/cloudflare/migrations/0110_image_ocr_backfill.sql): cursor persistente para descoberta incremental de anexos históricos.

Os índices são derivados. Nunca substituir a migração inicial, apagar o D1 ou recriar edições para corrigir busca. As migrações usadas pelo PR #109 já existiam; nenhuma migração nova de pesquisa foi necessária.

## 4. Normalização da consulta

[image-ocr.ts](../apps/api/src/image-ocr.ts) contém `ocrSearchExpression`, compartilhada pelas três fontes FTS. O código:

1. Limita a entrada a 500 caracteres nos serviços e no schema da rota de busca.
2. Normaliza em NFC e extrai sequências de letras, números e marcas Unicode.
3. Usa no máximo 16 tokens, entre aspas, com `*` de prefixo e conjunção `AND`.
4. Retorna lista vazia quando não há tokens; no acervo também exige proprietário não vazio.

| Entrada          | Expressão FTS gerada          |
| ---------------- | ----------------------------- |
| `misericordia`   | `"misericordia"*`             |
| `amor esperança` | `"amor"* AND "esperança"*`    |
| `confissões`     | `"confissões"*`               |
| `amor OR fé`     | `"amor"* AND "OR"* AND "fé"*` |

Em FTS, `OR` é um token literal neste exemplo, não um operador enviado pelo usuário. Não há parser booleano avançado, busca vetorial, stemming ou busca aproximada no endpoint. As expressões são construídas com tokens extraídos, e SQL usa parâmetros bound (`.bind(...)`), sem interpolar texto do usuário no comando.

`originalOcrSnippet` recorta o texto original, não o normalizado: encontra a primeira palavra cujo token começa com algum termo dobrado sem acentos/caixa, inclui até cinco palavras anteriores, devolve até 24 palavras e acrescenta reticências quando há conteúdo fora do recorte. Se nenhum termo casar (por exemplo, título encontrado no catálogo e não no corpo), devolve o início. Espaços são normalizados no snippet, mas o original persistido permanece intacto.

## 5. Pipeline de recuperação do acervo

Entrada: `searchLibrary(db, owner, url)` em [library-search.ts](../apps/api/src/library-search.ts).

### 5.1. Primeiro: consulta de referência bíblica

[library-reference-search.ts](../apps/api/src/library-reference-search.ts) verifica se o texto termina em capítulo ou capítulo/versículo, consulta os livros disponíveis do proprietário com status elegível e delega ao contrato [bible-reference.ts](../packages/contracts/src/bible-reference.ts). Esse módulo é compartilhado entre API e interface pelo export `@rodkisten/jardim-contracts/bible-reference`.

`resolveBibleReference` aceita nome ou abreviação portuguesa, capítulo, separador vírgula ou dois-pontos e intervalo com hífen/travessão curto. Exemplos: `Sl 2,3`, `Jo 3:16`, `João 3,16-18`, `Salmos 2`. Normaliza o slug sem diacríticos, usa aliases de livros católicos e resolve somente nomes existentes no catálogo. `Jo` desambiguado aponta para João; `Jó` com acento identifica o outro livro. Capítulos válidos estão entre 1 e 150; versículos positivos e intervalos crescentes, com até três dígitos.

O SQL une referência → spans → unidade → edição → obra, com condições por owner e edição, restringe `w.kind='bible'`, livro, capítulo e intervalo de versículos; sem intervalo, consulta 1–999. Ordena por versículo, edição e sequência, limita a 50 linhas e retorna apenas o primeiro recorte por edição. O snippet usa `body.slice(start,end).slice(0,500)`. Portanto uma consulta de intervalo não devolve todos os versículos como hits separados, nem concatena todos os spans. Quando há ao menos um resultado canônico, ele substitui o caminho textual **da fonte acervo**; publicações e OCR ainda são pesquisados. Sem resultado canônico, o acervo volta à pesquisa textual.

### 5.2. Segundo: recuperação textual por coleção

Alexandria e Bíblia usam consultas FTS separadas e paralelas, para evitar que uma coleção volumosa monopolize as primeiras posições. Estrutura equivalente à consulta real:

```sql
SELECT u.id AS unitId, e.id AS editionId, w.id AS workId,
       w.title, u.reference, u.ordinal, u.body,
       bm25(scriptorium_search, 4, 1) AS score
FROM scriptorium_search
JOIN scriptorium_units u ON u.id = scriptorium_search.rowid
JOIN scriptorium_editions e ON e.id = u.edition_id
  AND e.owner_id = u.owner_id
JOIN scriptorium_works w ON w.id = e.work_id
  AND w.owner_id = e.owner_id
WHERE scriptorium_search MATCH ? AND u.owner_id = ?
  AND w.kind <> 'bible' -- usar = 'bible' para a outra coleção
ORDER BY score, u.id
LIMIT 25;
```

BM25 menor é melhor; o peso de `reference` é 4, o de `body` é 1. São até 25 unidades de cada coleção, antes da deduplicação e da fusão. O corpus não é transferido integralmente: o corpo é lido no Worker para produzir trechos limitados.

### 5.3. Terceiro: encontrar versículo dentro da unidade textual

[library-bible-search.ts](../apps/api/src/library-bible-search.ts), `findBibleTargets`, consulta todos os spans dos IDs recuperados em uma única consulta bound por proprietário. As referências precisam estar em `candidate` ou `verified`; os IDs de edição da unidade e do span precisam coincidir. O texto do span é extraído com offsets do original e convertido em tokens sem acentos e em minúsculas. Todos os até 16 termos devem corresponder a prefixos de palavras dentro daquele span. A primeira correspondência por unidade (ordem `r.id,s.sequence`) fornece livro, capítulo, versículo e texto para o snippet. Se a correspondência existe somente na unidade inteira, atravessa spans ou não possui mapeamento canônico, a resposta mantém a referência/ordinal editorial e abre o leitor de origem, sem inventar versículo.

### 5.4. Quarto: catálogo de títulos e edições

[library-catalog-search.ts](../apps/api/src/library-catalog-search.ts) consulta metadados de edições pertencentes ao proprietário e testa tokens dobrados por prefixo sobre `title + label`. Isso permite encontrar `confissoes` mesmo se a unidade não contém o título, ou `Jerusalem` quando presente no label. Seleciona até 10 edições candidatas (a consulta de metadados não tem `ORDER BY`); recupera a primeira unidade de cada edição por ordinal, ordena por título e ID da edição e gera snippet. Edições sem unidades não produzem hit. Não há score de similaridade do título: o hit recebe score bruto zero e precedência na lista. Autor não é campo independente deste índice.

### 5.5. Quinta etapa: ordenação do acervo

Resultados de texto são intercalados por posição `[Alexandria[0], Bíblia[0], Alexandria[1], Bíblia[1], ...]`. Resultados de catálogo são antepostos. Um `Set<number>` elimina unidades repetidas por `unitId` (primeira ocorrência vence), em seguida limita a 50 hits. A garantia é de intercalamento antes do limite, não uma cota mínima de resultados bíblicos na resposta global. Um hit de catálogo pode ganhar de um hit textual da mesma unidade e perder o alvo canônico opcional.

## 6. Agregador global e relevância

[index.ts](../apps/api/src/index.ts) despacha `GET /v2/search` para `searchUnified(env,url,"personal")` na camada autenticada. A aplicação atual é single-user, portanto o proprietário do acervo é explicitamente `personal`; não se aceita owner fornecido pelo cliente.

[publication-search.ts](../apps/api/src/publication-search.ts) pesquisa até 50 resultados por FTS, com `bm25(publication_search, 0, 8, 1, 4)` (ID não indexado, título, corpo, tags), snippet FTS de 24 tokens e desempate por `memory_id`. [image-ocr.ts](../apps/api/src/image-ocr.ts) pesquisa até 50 anexos com BM25 em `image_ocr_search`, junta resultado/job/referência de mídia, restringe profile `pt-v1` e usa o texto bruto para snippet de origem.

[unified-search.ts](../apps/api/src/unified-search.ts) aguarda as três fontes em paralelo com `Promise.allSettled`. `fuseSearchResults` atribui a cada item de posição zero-based i a pontuação `1 / (60 + i + 1)`; ordena decrescentemente e corta em 50. É uma fusão por posição inspirada em reciprocal rank fusion, sem soma de ranks entre documentos de tipos diferentes nem comparação de BM25 de tabelas distintas. Em empates a ordem de entrada é publicações, acervo, imagens (sort estável). Exemplo: primeiro item de cada fonte tem score 1/61, o segundo 1/62. Alexandria e Bíblia constituem uma fonte agregada de ranking, não duas fontes independentes no agregador global.

Uma fonte falha se lançar exceção ou responder HTTP não OK. Falhas são registradas como `search.source_failed` com o nome da fonte; o agregador retorna outras listas normalmente com `unavailableSources`. Se as três falharem, retorna 503. As subconsultas do acervo ainda usam `Promise.all`: falha em uma delas invalida toda essa fonte. Não há retry automático do Worker.

## 7. Contrato HTTP

- Método: `GET /v2/search?q=<texto>` (sessão autenticada, mesma origem).
- Sucesso: HTTP 200, `Cache-Control: private, no-store`, objeto `{ results, unavailableSources }`.
- Resultado vazio: `results: []`; se nenhuma fonte falhou, `unavailableSources: []`.
- Falha total: HTTP 503, `{ "error": "Search unavailable" }`.
- `unavailableSources` pode conter `publication`, `image`, `library`. Não representa falta de correspondência, nem separa as duas coleções do acervo.

Exemplo sintético e reduzido de formato (não resposta observada em produção):

```json
{
  "results": [
    {
      "kind": "library",
      "source": "bible",
      "unitId": 2,
      "editionId": "edition-bible",
      "workId": "work-bible",
      "title": "Bíblia",
      "reference": "Salmos 2:3",
      "ordinal": 19,
      "snippet": "Trecho sintético",
      "bible": { "book": "Salmos", "chapter": 2, "verse": 3 },
      "score": 0,
      "rankScore": 0.01639344262295082
    }
  ],
  "unavailableSources": []
}
```

Para publicação: `kind`, `memoryId`, `title`, `snippet`, `score`, `rankScore`. Para imagem: `kind`, `mediaId`, `engine`, `snippet`, `score`, `rankScore`. Para acervo: os campos do exemplo, com `bible` opcional e `source` podendo ser `alexandria`. A identidade está nos IDs originais. `reference` é uma apresentação textual, não identificador de navegação; `ordinal` é o índice de conteúdo de uma edição, não o ID da obra.

## 8. Cliente, estado e navegação

### 8.1. Hook compartilhado

[use-cloud-ocr-search.ts](../apps/web/src/utils/use-cloud-ocr-search.ts) é o nome histórico do hook que atende as três fontes. Trim da consulta, debounce de 250 ms, cancelamento de timer/requisição anterior via AbortController, timeout de 8 segundos, `credentials: same-origin` e `cache: no-store`. Observa `online`/`offline`, refaz a consulta ao voltar a conexão e limpa listeners ao desmontar. Só apresenta resultado associado ao termo atual. Sem conexão, erro HTTP ou exceção não cancelada, marca `libraryUnavailable`.

A validação de forma descarta hits inválidos: snippet string, rank finito, tipos/IDs coerentes, ordinal inteiro seguro não negativo e alvo bíblico opcional com campos tipados. A resposta inteira não é validada via Zod neste hook. A propriedade `libraryUnavailable` reflete `unavailableSources` ou falha de transporte; payload sem array de resultados não gera hits.

Memórias são relacionadas somente por IDs atualmente presentes no estado local. OCR é associado por referências de mídia de anexos ativos; uma imagem compartilhada pode corresponder a mais de uma memória. Apenas o primeiro hit OCR por memória contribui para rank; quando texto de publicação e OCR casam, o cliente soma seus `rankScore`. Hits do acervo não dependem de uma memória local e seguem em `library`. O estado remoto é efêmero; não há cache persistente do corpus global nem envio a provedor de IA.

### 8.2. Busca completa

[journal.tsx](../apps/web/src/react/routes/journal.tsx) valida `q` (500 caracteres), `tag`, `view=constellation` e `kind=publication|image|library|alexandria|bible`. [useSearchPage.ts](../apps/web/src/features/search/hooks/useSearchPage.ts) atualiza `q` na URL com replace, combina memórias encontradas localmente e IDs ranqueados na nuvem, evita duplicar memórias, ordena pelo rank e aplica filtros de memórias.

[Search.tsx](../apps/web/src/features/search/pages/Search.tsx) oferece Tudo, Publicações, Imagens, Alexandria, Bíblia; `kind=library` permanece válido para os dois grupos. [LibrarySearchResults.tsx](../apps/web/src/features/search/components/LibrarySearchResults.tsx) exibe cada coleção com título, referência, trecho e realce (`SearchHighlight`), usando link TanStack Router. Não exibe acervo quando há hashtag, nem na constelação global sem filtro de acervo. A mensagem de fonte indisponível é um `role=status` e aparece em Tudo/Acervo/Bíblia/Alexandria.

Limitação observada na revisão de código: `kind=alexandria` e `kind=bible` filtram os cards do acervo, mas as condições de renderização de `ImageSearchResults` e `MemoryList` ainda só excluem o valor legado `library` (e outras categorias específicas). Assim, listas de memórias/imagens podem continuar visíveis com esses filtros; não afirmar isolamento visual total. Filtros não são enviados ao servidor: atuam sobre o conjunto global de até 50 hits.

Exemplos de URL: `/search?q=misericordia`, `/search?q=confissoes&kind=alexandria`, `/search?q=Jo%203%2C16&kind=bible`.

### 8.3. Jardim Command

[JardimCommand.tsx](../apps/web/src/components/JardimCommand.tsx), [useCommandEntries.ts](../apps/web/src/features/command/hooks/useCommandEntries.ts) e [query.ts](../apps/web/src/features/command/lib/query.ts). O overlay e `commandQuery` estão na URL, com debounce adicional de 180 ms da edição do texto. A lista combina atalhos, módulos ativos, favoritos/histórico, até oito memórias e até dez hits do acervo. Para pesquisas não vazias, `commandScore` ordena título/descrição; sem termo, uso recente e favorito ordenam as entradas. Chave de acervo: `source:editionId:unitId`, preservando identidade para histórico.

Diretivas top-level suportadas: `in:notas`, `in:acervo`, `in:alexandria`, `in:bíblia`, `in:ocr`, `in:navegação`, `is:favorito` e negação com `-` (ex.: `-in:ocr`). `in:acervo` inclui Alexandria e Bíblia. Os filtros são combinados com AND e não alteram o SQL. O parser preserva texto entre aspas/grupos ao extrair diretivas; isso não implica suporte a frases/expressões booleanas na busca FTS. A comparação das diretivas é case-insensitive, mas não faz folding de acento. O conjunto de dez hits é limitado antes da aplicação dos filtros da paleta.

### 8.4. Destinos dos resultados

[library-destination.ts](../apps/web/src/features/search/lib/library-destination.ts) centraliza a navegação usada tanto na página quanto na paleta:

| Condição                      | Destino                             | Parâmetros                                             |
| ----------------------------- | ----------------------------------- | ------------------------------------------------------ |
| Bíblia com alvo canônico      | `/fe/biblia/$book/$chapter/$verses` | slug do livro, capítulo, versículo, `edition` na query |
| Alexandria ou Bíblia sem alvo | `/faith`                            | `view=library`, `work=editionId`, `ordinal`            |
| Memória                       | `/memories/$id`                     | ID da memória                                          |

`bookSlug` e parser são compartilhados com a navegação bíblica. `work` é a chave de edição usada historicamente pelo leitor, não `workId`. [faith-search.ts](../apps/web/src/react/routes/faith-search.ts) valida ordinal seguro não negativo quando `view=library`. [Scriptorium.tsx](../apps/web/src/features/faith/components/Scriptorium.tsx) e [ScriptoriumReader.tsx](../apps/web/src/features/faith/components/ScriptoriumReader.tsx) recebem a edição e a posição de leitura para abrir o conteúdo de origem em vez de reiniciar no começo ou depender exclusivamente da posição salva. Referências/candidatos não resolvidos nunca devem ser convertidos em um versículo presumido.

## 9. Segurança e privacidade

- Reutilizar a sessão do Jardim e o contexto de proprietário no servidor. O modelo single-user usa `personal`; antes de suportar múltiplas contas, auditar também a ausência de predicados owner em publicações e OCR, que hoje dependem desse modelo.
- Todos os joins de conteúdo de acervo verificam coerência de owner e, quando necessário, edição.
- FTS recebe expressão construída de tokens e todos os valores dinâmicos são bound. As listas de placeholders são formadas de IDs ou contagens internas, não texto livre.
- A pesquisa é somente leitura; não altera textos, índices, notas, OCR, preferências ou registros de leitura no momento da consulta.
- Respostas globais bem-sucedidas são privadas e não armazenáveis em cache HTTP; o navegador solicita no-store.
- Não registrar conteúdo privado, cookies, credenciais, transcrições ou consultas brutas ao investigar falhas. Logs de fonte do agregador contêm somente a categoria.
- Exemplos e testes devem usar dados sintéticos; não versionar acervo protegido, exportações privadas ou originais.

## 10. Testes e evidências

[tests/library-search.test.ts](../tests/library-search.test.ts) usa `node:sqlite` (`DatabaseSync(':memory:')`) com as migrações reais 0103/0104 e um adaptador mínimo de `prepare().bind().all()` para simular D1. Chama `searchLibrary` real, não um mock de resultado. Fixtures de duas coleções do owner `personal` e de uma obra de outro proprietário testam:

- Pesquisa sem acento `misericordia` encontra Alexandria e Bíblia e conserva a palavra acentuada no snippet.
- Resultado textual preserva IDs de edição/ordinal e mapeia a unidade bíblica a Salmos 2:3.
- Obra de outro proprietário não aparece na resposta.
- Referência direta `Sl 2,3` devolve a edição bíblica e alvo correto.
- Pesquisa `confissoes` encontra título de catálogo sem exigir o título no corpo.

Pré-requisito de execução: Node 24 compatível com `package.json`, pnpm 12.23.0 e lockfile congelado. O helper [prepare-typecheck.mjs](../tooling/prepare-typecheck.mjs) gera, se ausentes, os tipos Wrangler do Worker, cliente Prisma e assets incorporados da API, para que worktrees recém-criadas sejam verificáveis sem versionar artefatos gerados.

```bash
pnpm install --frozen-lockfile
pnpm exec vitest run tests/library-search.test.ts
pnpm format:check
pnpm check
```

`pnpm check` executa lint, build, Wrangler types, typecheck e Vitest. Se lint global já estiver vermelho, registrar o erro e executar as demais etapas independentemente; não tratar lint como aprovado. Não corrigir dívida não relacionada no mesmo PR. `pnpm verify` é o script sem lint.

Histórico verificável do PR #109:

| Evidência                                                                      | Estado                                                                |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| [CI do PR](https://github.com/rodkisten/jardim/actions/runs/50471701834)       | Sucesso: build, types, typecheck e Vitest; lint não bloqueante        |
| [CI da main](https://github.com/rodkisten/jardim/actions/runs/50492436497)     | Sucesso                                                               |
| [Deploy da main](https://github.com/rodkisten/jardim/actions/runs/50492436343) | Sucesso: migrações aditivas, Worker, frontend RSC e smoke de produção |
| Busca autenticada no corpus real e navegação Safari/iPhone                     | Pendente de validação específica                                      |

Os testes acima não provam cobertura de todos os livros/versículos importados, latência real, isolamento visual de filtros, nem funcionamento offline integral do acervo.

## 11. Runbook de diagnóstico

### Sintoma: não aparecem livros ou versículos

1. Confirmar versão/hashes do deploy do backend e frontend e que `/v2/search` pertence ao mesmo ambiente.
2. Em sessão autenticada, usar DevTools Network para conferir GET, `results` e `unavailableSources` com `q=misericordia`. Não compartilhar tokens ou conteúdo privado.
3. Testar um título exato de edição conhecida e uma referência conhecida (`Sl 2,3` ou `Jo 3,16`) separadamente. Um texto inexistente na edição importada não é falha do motor.
4. Se `library` indisponível, conferir `search.source_failed` e existência das migrações. Se há hits na API mas não na UI, conferir validação do hook, tipo, filtro, hashtag, constelação, limites e estado de rede.
5. Se a navegação abre obra/posição errada, conferir `editionId`, `ordinal`, objeto `bible`, slugs e mapeamento de spans; comparar offsets com a unidade original.
6. Se faltam hits de OCR, distinguir OCR local de jobs remotos, conferir profile `pt-v1`, estado da fila e referência de mídia válida.

Consultas de diagnóstico somente leitura, para operador autorizado no D1 correto. Executar primeiro em ambiente local/preview; substituir parâmetros por valores bound no cliente administrativo, nunca interpolação de entrada:

```sql
-- Cobertura relativa por coleção (não mede completude editorial).
SELECT w.kind, COUNT(DISTINCT e.id) AS editions, COUNT(u.id) AS units
FROM scriptorium_works w
JOIN scriptorium_editions e ON e.work_id=w.id AND e.owner_id=w.owner_id
LEFT JOIN scriptorium_units u ON u.edition_id=e.id AND u.owner_id=e.owner_id
WHERE w.owner_id=? GROUP BY w.kind;

-- Distribuição de referências por status e edição.
SELECT edition_id, status, COUNT(*) AS refs
FROM scriptorium_bible_references
WHERE owner_id=? GROUP BY edition_id, status;

-- Ocorrências FTS por tipo, usando expressão sintética.
SELECT w.kind, COUNT(*) AS hits
FROM scriptorium_search
JOIN scriptorium_units u ON u.id=scriptorium_search.rowid
JOIN scriptorium_editions e ON e.id=u.edition_id AND e.owner_id=u.owner_id
JOIN scriptorium_works w ON w.id=e.work_id AND w.owner_id=e.owner_id
WHERE scriptorium_search MATCH ? AND u.owner_id=?
GROUP BY w.kind;
```

Não usar `COUNT(*)` simples da tabela FTS external-content como prova de integridade do índice: leituras sem MATCH podem refletir a tabela de conteúdo. Prefira MATCH conhecido e verificação dos triggers. Reparos de índice, se necessários, devem ser planejados, testados em snapshot seguro e autorizados separadamente; não apagar dados nem executar rebuild indiscriminado.

## 12. Limites e próximos incrementos

| Aspecto   | Hoje                                               | Evolução sugerida (não implementada)                                                       |
| --------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Cobertura | Unidade/edição importada                           | Métricas de cobertura e integridade por edição                                             |
| Metadados | Título e label, scan do catálogo do owner          | Índice de autor, assunto e títulos normalizados                                            |
| Filtro    | No cliente, após limite global                     | Filtros por fonte no servidor, paginação/cursor                                            |
| Ranking   | BM25 por fonte, intercalamento e fusão por posição | Benchmark de relevância, cotas e deduplicação com preservação de alvo                      |
| Bíblia    | Primeiro span elegível por unidade/edição          | Agregação de spans e intervalos, avaliação de candidatos                                   |
| Falhas    | Três fontes independentes, acervo unitário         | Disponibilidade separada por coleção, telemetria de latência e contagens sem texto privado |
| Offline   | Memórias e OCR local                               | Estratégia explícita de cache privado seletivo do acervo                                   |
| Interface | Cards e filtros existentes                         | Corrigir isolamento visual Alexandria/Bíblia, testar teclado/Safari/iPhone                 |

## 13. Checklist para adicionar outra fonte

- Definir identidade e referência de origem, limites, proprietário, persistência e política de privacidade.
- Implementar busca isolada com parâmetros bound, ranking determinístico e tratamento de falha.
- Integrar ao agregador com tipo discriminado e indicação de indisponibilidade, evitando comparação direta de escalas BM25.
- Atualizar contrato/validação do cliente, filtros da rota e paleta, deduplicação, acessibilidade e navegação.
- Testar dados sintéticos, acentos, entrada vazia, permissões, limites, fonte falhando, concorrência/cancelamento e destinos.
- Validar formatação, lint, build, typecheck e Vitest. Fazer smoke autenticado sem capturar conteúdo privado; registrar o que foi observado e o que está pendente.
- Atualizar README e este guia, preservando migrações e dados de produção.

## 14. Mapa de código

| Camada                 | Arquivos                                                                                                                                                                   |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entrada HTTP           | `apps/api/src/index.ts`                                                                                                                                                    |
| Agregador              | `apps/api/src/unified-search.ts`                                                                                                                                           |
| FTS de publicações/OCR | `apps/api/src/publication-search.ts`, `apps/api/src/image-ocr.ts`                                                                                                          |
| Acervo                 | `apps/api/src/library-search.ts`, `library-catalog-search.ts`, `library-reference-search.ts`, `library-bible-search.ts`                                                    |
| Contrato de referência | `packages/contracts/src/bible-reference.ts`, export em `packages/contracts/package.json`                                                                                   |
| Persistência           | `infra/cloudflare/migrations/0103_scriptorium.sql`, `0104_scriptorium_bible_index.sql`, `0107_image_ocr.sql`, `0108_publication_search.sql`, `0110_image_ocr_backfill.sql` |
| Cliente                | `apps/web/src/utils/use-cloud-ocr-search.ts`                                                                                                                               |
| Busca completa         | `apps/web/src/features/search/pages/Search.tsx`, `hooks/useSearchPage.ts`, `components/LibrarySearchResults.tsx`                                                           |
| Paleta                 | `apps/web/src/components/JardimCommand.tsx`, `apps/web/src/features/command/hooks/useCommandEntries.ts`, `lib/query.ts`                                                    |
| Rotas                  | `apps/web/src/react/routes/journal.tsx`, `faith-search.ts`, `apps/web/src/features/search/lib/library-destination.ts`                                                      |
| Leitores               | `apps/web/src/features/faith/components/Scriptorium.tsx`, `ScriptoriumReader.tsx`, `pages/bible-location.ts`, `pages/bible-reference.ts`                                   |
| Validação              | `tests/library-search.test.ts`, `tooling/prepare-typecheck.mjs`, `package.json`                                                                                            |
