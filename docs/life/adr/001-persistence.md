# ADR 001-persistence · Persistência canônica

**Estado:** Proposto

## Contexto
LIFE é um domínio privado integrado ao Jardim. A implementação ainda depende da auditoria dos contratos reais.

## Decisão proposta
Reutilizar D1 ou Neon conforme contrato; não fazer dual-write. Validar migrations e ownership antes de escolher.

## Alternativas
Manter infraestrutura existente versus criar subsistema dedicado; escolher a opção mínima que preserve integridade e privacidade.

## Consequências e validação
Registrar evidências, testes de falha e riscos residuais antes de aceitar o ADR.

[Índice](../README.md)
