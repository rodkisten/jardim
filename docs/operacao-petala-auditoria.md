# Auditoria inicial

- diary-editor-config: StarterKit, Markdown, TableKit, TaskList/TaskItem, Typography, Highlight, MediaNode, CulturalEmbedNode e GardenCodeViews já instalados.
- GardenCodeViews: NodeView de codeBlock language= garden, renderiza GardenWidget e GardenInspector; preserva JSON textual. Reutilizar antes de introduzir schemas novos. Evitar remount por alteração de source.
- DiaryEditor: inicializa Markdown/split quando hasGardenMarkdown; não alterar default de documentos legados antes de validar round-trip.
- createDiaryContent: documento rico ou parágrafos literais; Markdown legado precisa de parser protegido.
- DiaryEditorToolbar: modos Visual, Markdown, Split; substituir Split por troca explícita com flush e validação.
- useDiaryMarkdown: conversão debounced e comparação AST; preservar fonte original em falhas.
- garden-editor.test: 22 tipos, temas e identidades; testa remark, não round-trip TipTap real.
- Primeiro commit funcional: shouldRerenderOnTransaction=false. Auditar controles dependentes de seleção via useEditorState.
- Próximo gate: fixtures TipTap headless para todos os blocos, mídia, links e Markdown desconhecido. Só ativar visual default após provar preservação. Testar também IME e iPhone manualmente.
