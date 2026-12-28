# 🔐 7. Segurança e privacidade

> [!CAUTION]
> LIFE pode conter dados extremamente sensíveis. O lançamento depende de isolamento comprovado, não apenas de esconder a rota.

- Autorização por proprietário em todas as operações, anexos e vínculos; testes de IDOR com dois usuários.
- TLS, criptografia em repouso conforme infraestrutura e avaliação de criptografia client-side com gestão de chaves, recuperação e impacto na busca. Não prometer E2EE antes de implementar e verificar.
- Reautenticação para operações sensíveis; biometria via mecanismos suportados, sem prometer acesso direto ao Face ID pela web.
- URLs de mídia privadas e temporárias; sem conteúdo em logs, traces, analytics, sourcemaps, notificações, previews ou fixtures.
- Controle de retenção, exclusão, backups e exportação portátil; esclarecer limites de remoção de backups.
- Sem retrospectivas íntimas inesperadas na home; notificações discretas e opt-in.
- Threat model: dispositivo compartilhado, sessão expirada, troca de conta, XSS, IDOR, URLs vazadas, importação maliciosa, prompt injection e perda de chaves.



[🌻 Índice](README.md) · [Issue mãe](https://github.com/rodkisten/jardim/issues/118)
