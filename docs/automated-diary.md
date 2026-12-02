# Publicação automática no Jardim Cloud

O endpoint grava memórias **no D1 existente** e participa das rotas de leitura e sincronização da timeline. O TXT é exportado a partir do registro remoto, sem cópia intermediária. O cache local permanece enquanto a migração cloud-first do editor e demais módulos não estiver concluída.

## Preparar o serviço

Crie uma credencial exclusiva para as automações, diferente da senha de login, no ambiente Cloudflare Workers:

\`\`\`sh
wrangler secret put JARDIM_AUTOMATION_TOKEN
\`\`\`

Sem o secret, a API retorna 503. Não exponha a credencial em JavaScript, em arquivos Git, em logs ou no navegador.

## Publicar

- 08h00 (Brasília): \`PUT /v2/diary/automated/YYYY-MM-DD/morning\`
- 23h30 (Brasília): \`PUT /v2/diary/automated/YYYY-MM-DD/evening\`

O servidor exige autenticação no cabeçalho \`Authorization: Bearer <service-token>\`. Os chamadores de serviço não precisam manter uma sessão de navegador.

Exemplo do JSON:

\`\`\`json
{
  "title": "Colheita do dia",
  "markdown": "## Acontecimentos\n\nSomente fatos verificados e reflexões.",
  "tags": ["projetos"],
  "music": { "title": "Música verificada", "artist": "Artista", "url": "https://open.spotify.com/..." },
  "image": { "alt": "Representação visual", "mediaId": "UUID de imagem já enviada ao Jardim" }
}
\`\`\`

A imagem pode usar \`url\` HTTPS no lugar de \`mediaId\`. Não envie os dois campos juntos. Para usar uma imagem armazenada no R2, faça upload previamente pelo endpoint de mídia com sessão válida. Música e imagem são opcionais quando não existe uma referência verificada, nunca inventadas.

O servidor deriva um UUID fixo do par data/período: a primeira publicação recebe 201, a repetição idêntica 200, e outra versão recebe 409 para proteger as alterações feitas pelo usuário.

## TXT Markdown

\`GET /v2/diary/automated/YYYY-MM-DD/{morning|evening}.txt\` com sessão autenticada do Jardim devolve um download TXT UTF-8 formatado em Markdown.

## Próximos blocos

Conectar os workflows de 08h e 23h30 ao serviço e provisionar secret; tornar o servidor a fonte primária de todas as telas React; migrar registros ainda exclusivos do IndexedDB com backup, reconciliação e validação. Não apagar conteúdo local antes de confirmar a cópia remota.
