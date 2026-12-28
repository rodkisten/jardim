# Transcrição de áudio e pesquisa global

Status: implementação em branch, não ativada em produção. O pipeline de
reconhecimento, persistência e transporte passou em 6 testes direcionados e
typecheck na revisão 7886121. A integração de busca e navegação ainda depende
dos gates da revisão correspondente e da validação ponta a ponta.

## Fluxo e fronteiras

```mermaid
flowchart TD
  A[Upload de áudio no Jardim] --> B[R2 privado: ID e SHA-256]
  B --> C[D1: fila de transcrição]
  S[Cron: varredura de anexos históricos] --> C
  C --> D[Worker: lease exclusiva]
  D --> E[R2 Orb Media: namespace Jardim]
  E --> F[Orb Media: autenticação e cache]
  F --> G[Serviço ASR privado na VPS]
  G --> H[Segmentos com offsets em ms]
  H --> I[D1: transação e FTS5]
  I --> J[GET /v2/transcripts/:id]
  I --> K[GET /v2/search]
  J --> L[VoicePlayer]
  K --> M[Busca completa e Jardim Command]
  M --> L
```

- O áudio original permanece no R2; a transcrição é dado derivado e não
  altera o Markdown, o documento TipTap nem o arquivo original.
- O endpoint interno do Orb Media recebe uma chave imutável e a autenticação
  do tenant através da service binding, sem entregar o token ao navegador.
- O reconhecimento utiliza faster-whisper no serviço privado do Orb. A
  instalação do modelo, configuração do serviço e smoke com áudio real
  precisam ocorrer antes da ativação.
- O desenho atual é single-user, conforme o escopo do Jardim. Não constitui
  uma política de autorização multi-tenant para um Jardim futuro.

## Fila, identidade e retomada

A migração `0112_audio_transcript_jobs.sql` cria a tabela
`audio_transcript_jobs` e o cursor persistente de backfill. A migração
`0109_audio_transcripts.sql` contém o esquema de transcrições e FTS5.
As migrações são aditivas; não resetar a base.

1. `media.ts` grava o anexo com uma condição de imutabilidade e metadado
   SHA-256. Após sucesso, o upload de áudio solicita enfileiramento quando
   `AUDIO_TRANSCRIPTION_ENABLED=true`. Erros da fila não invalidam o upload.
2. `audio-transcript-queue.ts` rejeita IDs inválidos, formatos não suportados,
   arquivos vazios, maiores que 12 MiB ou sem identidade SHA-256. O mesmo
   ID/digest não cria duplicatas; uma identidade conflitante é rejeitada.
3. `audio-transcript-runner.ts` percorre até 50 objetos do R2 por execução,
   quando `AUDIO_TRANSCRIPTION_BACKFILL_ENABLED=true`, com cursor armazenado
   no D1, e agenda nova varredura diária após a última
   página. O cron existente executa apenas um reconhecimento por invocação.
4. O claim SQL seleciona um job devido e impede outra lease global ativa.
   Lease de cinco minutos; até cinco tentativas; retentativa com backoff
   limitado a uma hora. Falhas permanentes são registradas como failed.
5. `audio-transcript-transport.ts` transfere os bytes para
   `originals/tenants/jardim/asr/<sha256>`. Confere ETag, tamanho, MIME e
   digest, utiliza put condicional e revalida o original antes de aceitar
   a resposta. O timeout da chamada é 115 segundos e o JSON recebido
   é limitado a 512.000 bytes.
6. `audio-transcript-persist.ts` valida schemaVersion 1, engine, idioma e
   até 4.000 segmentos com ordinais sequenciais, corpo não vazio, offsets
   inteiros e intervalo positivo (máximo de 30 minutos por offset).
   Na mesma transação D1: upsert de cabeçalho, remoção de segmentos antigos,
   inserção por json_each, atualização dos triggers FTS e conclusão.
   O token da lease, digest e validade temporal protegem todas as escritas.
7. `audio-transcript-worker.ts` classifica falhas permanentes e transitórias
   por códigos sanitizados. Não registra o conteúdo das falas nos logs.

Estados: pending, running, complete e failed. O estado not_indexed é uma
resposta de leitura para um anexo sem job nem transcrição. Um registro
complete sem segmentos significa que nenhuma fala foi reconhecida, não falha.

## API do player

Rotas autenticadas no Worker do Jardim:

| Método | Caminho | Finalidade |
| --- | --- | --- |
| GET | /v2/transcripts/:id | Ler estado e segmentos do digest atual |
| POST | /v2/transcripts/:id | Enfileirar anexo existente |
| POST | /v2/transcripts/:id/retry | Reabrir job failed |
| GET | /v2/search?q=termo | Consultar fontes unificadas |

O GET da transcrição verifica a existência do áudio no R2 e o SHA-256 atual,
retornando dados somente para uma transcrição correspondente. Os segmentos
contêm ordinal, startMs, endMs e body; resposta privada, sem cache HTTP.
As ações de processamento são condicionadas à feature flag.

O componente VoiceTranscript é compartilhado pelo VoicePlayer nas variantes
compact, standard e immersive. Busca dados sob demanda, ao abrir a seção;
consulta o estado a cada cinco segundos enquanto pending/running e cancela
a leitura ao fechar. Apresenta estados de fila, falha, vazio e indisponibilidade.
Segmentos são selecionáveis, possuem timestamps clicáveis e recebem destaque
quando o relógio do player está no intervalo correspondente. Não há timestamps
por palavra nem autoplay a partir de uma busca.

## Índice e ranking unificado

O FTS5 `audio_transcript_search` usa conteúdo externo da tabela
`audio_transcript_segments` e tokenizer unicode61 remove_diacritics 2.
Triggers de INSERT, DELETE e UPDATE sincronizam o índice com os segmentos;
a atualização decorre da mesma transação da persistência.

`audio-transcript-search.ts` reutiliza o construtor de expressão do OCR,
que prepara a pesquisa textual; limita a consulta a 500 caracteres e usa
bind no MATCH. Retorna até 50 segmentos ordenados por BM25 ascendente e ID
como desempate, com snippet (24 tokens), mediaId, segmentId, startMs, endMs
e score. Não se compara BM25 bruto entre índices diferentes.

`unified-search.ts` consulta publicações, imagens OCR, acervo (Alexandria e
Bíblia) e áudio em paralelo, usando Promise.allSettled. Cada fonte recebe
rankScore = 1 / (60 + posição começando em 1); os resultados são
intercalados e limitados a 50 no total. Falhas parciais aparecem em
unavailableSources; apenas a falha de todas as fontes gera HTTP 503.
O resultado de áudio usa kind=audio, sem alterar os contratos das outras
categorias.

Exemplo sintético (não contém conteúdo pessoal):

```json
{
  "kind": "audio",
  "mediaId": "12345678-1234-4234-9234-123456789abc",
  "segmentId": 42,
  "startMs": 12000,
  "endMs": 15000,
  "snippet": "Uma lembrança gravada",
  "score": -1,
  "rankScore": 0.01639344262295082
}
```

## Cliente e deep links

`use-cloud-ocr-search.ts` é o hook compartilhado da consulta unificada,
mantendo o nome antigo para compatibilidade. Debounce de 250 ms, timeout
de oito segundos, abort ao trocar a consulta, e nova consulta nos eventos
online/offline. Valida a forma dos hits de áudio e só associa segmentos a
memórias que referenciam aquele ID de anexo em Markdown ou richDocument.
A associação reutiliza o parser histórico imageReferences, cujo nome é
específico de OCR mas que extrai IDs de mídia independentemente de MIME.
Resultados órfãos não aparecem na lista do cliente. Para o ranking de
memórias, apenas o primeiro segmento de áudio contribui por memória.

- /search?kind=audio mostra os trechos correspondentes, respeitando a
  seleção de hashtag. A busca sem filtro também mostra transcrições.
- Jardim Command tem categoria Áudio, filtro in:áudio e entradas por
  segmento, com título da memória, timestamp e trecho.
- Ambas navegam para /memories/<id>?audioId=<uuid>&audioStartMs=12000.
  O schema do router valida os dois parâmetros como par, UUID e inteiro
  não negativo limitado. Zero é válido.
- AudioTargetContext delimita o alvo à memória aberta. Attachment carrega
  imediatamente o alvo mesmo fora do viewport. O VoicePlayer do ID correto
  rola até o trecho e posiciona o áudio após ter metadados disponíveis;
  sua seção de transcrição abre inicialmente expandida. Não inicia a
  reprodução automática nem altera os demais players.

## Validação e ativação

Testes direcionados: fila e lease; persistência atômica, FTS e stale writer;
transporte com falhas e validação de identidade; isolamento das quatro
fontes; validação de parâmetros do deep link. Antes de merge, executar
formatação, pnpm check, typecheck, build e Vitest de acordo com AGENTS.md.

Sequência operacional:

1. Validar PR do Orb #62, configurar modelo local, credenciais privadas e
   origem de ASR; verificar resposta com fixture não pessoal.
2. Validar PR Jardim #111, aplicar migrações aditivas e conferir bindings
   ORB_MEDIA e ORB_MEDIA_API e o token de serviço. Não registrar segredos.
3. Deploy com processamento desativado; verificar endpoints sem reconhecimento.
4. Ativar AUDIO_TRANSCRIPTION_ENABLED somente quando o serviço estiver
   disponível. Manter AUDIO_TRANSCRIPTION_BACKFILL_ENABLED=false e testar
   upload de fixture, claim, persistência, pesquisa por fala e abertura do
   timestamp no Safari/iPhone. As duas flags começam em false no Wrangler.
5. Monitorar jobs failed, backlog e capacidade do serviço antes de ativar
   AUDIO_TRANSCRIPTION_BACKFILL_ENABLED para permitir o processamento histórico. Se necessário desativar a flag, preservando
   os resultados já gravados.

Limitações a verificar: desempenho de áudio longo, memória da VPS,
precisão do modelo em português, retenção dos derivados no Orb, limpeza
de transcrições e do índice em exclusão definitiva de anexos, e navegadores
reais. O cliente filtra referências removidas, mas isso não substitui
uma política de expurgo no servidor. Nenhum teste sintético prova que o
reconhecimento real, a navegação móvel ou a ativação em produção funcionam.
