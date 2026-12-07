# Faith publications API

`POST /faith/publications` with `Authorization: Bearer $JARDIM_AUTOMATION_TOKEN` and JSON body.

```json
{
  "section": "fides-et-ratio",
  "key": "lesson-001",
  "title": "A revelação divina",
  "markdown": "## Escritura e Tradição",
  "tags": []
}
```

201 creates a memory; 200 acknowledges an identical retry; 409 rejects changed or deleted records. 400 invalid input, 401 invalid token, 413 oversized body, 503 unavailable service. The existing memory sync transports publications to the reader. No database migration required. Orb MCP integration and end-to-end verification remain separate tasks.
