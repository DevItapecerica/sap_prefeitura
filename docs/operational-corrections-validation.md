# Evidências das correções operacionais

Data: 17/11/2026. Execução com Node 22.23.5 local ao workspace; nenhuma troca da instalação global do Node. As migrations, seeds, dados e serviços correntes não foram alterados.

## Verificações aprovadas

- SAP: tipos de aplicação e scripts, lint, formatação, arquitetura, cobertura e build. A suíte contém 546 testes. Cobertura medida: 91,71% em linhas/statements, 94,33% em funções e 90,79% em branches.
- API PDF: arquitetura, build e 52 testes. Cobertura medida: 98,03% em linhas/statements, 98,65% em funções e 94,40% em branches.
- Frontend: tipos, lint incluindo os módulos TypeScript migrados, arquitetura, build, orçamento do bundle e 241 testes. O conjunto crítico atingiu 96,16% de linhas, 94,89% de statements, 91,38% de funções e 87,46% de branches. Os mínimos existentes para os demais módulos foram preservados.
- Contratos OpenAPI SAP/PDF e tipos gerados do frontend atualizados. Os status operacionais 502/503 estão documentados no contrato SAP.
- Playwright/Chromium: 18 testes aprovados de login, jornadas críticas, acessibilidade, pagamento CSV e holerites, incluindo desktop/mobile e conflito 409. Esses testes de interface usam respostas sintéticas; não representam integração ponta a ponta com MariaDB.
- `promtool` da imagem `prom/prometheus:v3.13.3`: sintaxe das 11 regras e testes de erro, recuperação, ausência de tráfego, prontidão e latência das duas APIs aprovados. Referências/anchors do runbook conferidos.
- Composes principal/desenvolvimento, SAP, PDF e monitoramento: estrutura validada com `config --quiet` e arquivos de exemplo. A configuração local real não passou na interpolação por ausência de `JWT_KEY`; arquivos `.env` não foram alterados.
- Imagem PDF construída com tag exclusiva de validação; o container sem rede/volumes renderizou os templates via Sharp/fontes e PDF-lib, em memória, usando Node 22.23.5.
- MariaDB 10.11 em container exclusivo, dados em tmpfs, porta aleatória publicada somente em loopback e usuário sem root: `npm run test:observability:db` passou para consultas reais, exceções, rollback, prontidão e labels sem SQL/identificadores. O teste cria e remove somente sua tabela sintética exclusiva.

## Limitação do bootstrap histórico

`npm run test:permissions:db` não completou a instalação limpa: a primeira passagem por `20261015132000-add-turno-snapshot-to-vinculos` terminou com `ER_BAD_FIELD_ERROR`. A migration isolada passou ao ser reexecutada no schema temporário. O bootstrap completo não foi declarado aprovado; a causa precisa de investigação própria. Nenhuma migration foi modificada para contornar o resultado.

O teste específico de observabilidade independe desse bootstrap e passou no banco real. Ele exige `DATABASE_URL` explícita apontando para loopback, schema terminado em `_permissions_test`, usuário sem root e `PERMISSIONS_TEST_RESET=YES`, conforme o validador de alvo existente. Não usa a configuração da base corrente.

## Escopo preservado

Redes/targets, autenticação/rate limit da API PDF, documentos legados em `/ft` e gateway de carteirinha permanecem como estavam. Alertas são acompanhados somente nos painéis; não há notificações externas ou implantação automática. Os Composes já modificados pelo usuário receberam apenas os ajustes de healthcheck previstos, preservando suas configurações.
