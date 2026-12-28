# 🔌 6. Integrações

| Provedor | Uso | Caminho proposto | Estado |
|---|---|---|---|
| Google Photos | Fotos e vídeos | Picker autorizado, importação selecionada, Takeout opcional | Discovery |
| iCloud Photos | Fotos e vídeos | Seletor de arquivos/fotos iOS, exportação ou companion nativo | Discovery |
| Spotify | Faixas e contexto musical | Links, OAuth quando permitido, exportação de histórico | Discovery |
| Apple Music | Faixas e biblioteca | Links/MusicKit quando autorizado | Discovery |
| Calendar | Eventos e viagens | ICS ou OAuth com escopo mínimo | Discovery |
| Gmail | Evidências de datas | Importação seletiva e consentida | Discovery |
| WhatsApp / Instagram | Conversas e arquivos | Exportações fornecidas pelo usuário | Discovery |
| Jardim / Orb ASR | Narrativa em voz | Bridge WSS autenticado e revisão | Dependência |
| Rustrak | Saúde operacional | Métricas técnicas sem conteúdo privado | Planejado |

> [!IMPORTANT]
> Não presumir acesso integral a bibliotecas de fotos, históricos musicais ou mensagens. Validar APIs, escopos, quotas, termos, expiração, revogação e disponibilidade antes de implementar. Importação manual permanece funcional sem conectores.

Pipeline: seleção → staging privado → normalização → deduplicação por origem/hash quando aplicável → candidatos → revisão → associação. Cancelamento, retry, progresso, revogação, exclusão e exportação. Não importar toda a caixa de e-mail ou biblioteca por padrão.



[🌻 Índice](README.md) · [Issue mãe](https://github.com/rodkisten/jardim/issues/118)
