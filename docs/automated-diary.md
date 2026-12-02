# Publicação automática no Jardim

O Jardim usa D1 como armazenamento de memórias na nuvem e R2 para mídia.

## Registros diários

- `morning`: 08h00, planejamento e próximos passos.
- `evening`: 23h30, acontecimentos reais, aprendizados, música e imagem.

Usar um endpoint de serviço autenticado, com idempotência por data e período, sem expor credenciais no frontend.

O formato é Markdown e cada registro deve permitir exportação TXT em UTF-8.

Enquanto a migração cloud-first não estiver completa, preservar as memórias já sincronizadas e o cache offline.
