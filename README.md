# SAP Prefeitura — API principal

## Holerites de folha fechada

Na consulta da folha fechada, cada bolsista pode receber seu holerite individual. `GET /frente-de-trabalho/relatorio/edital/:id/holerites/:bolsistaId?mes=AAAA-MM` devolve PDF; `POST /frente-de-trabalho/relatorio/edital/:id/holerites` com `{ "mes": "AAAA-MM" }` solicita ZIP assíncrono. Ambos exigem `gerar_relatorio_edital` e recusam folha aberta. A seleção usa somente o snapshot, inclusive para participantes encerrados, sem consultar faltas atuais. Novos fechamentos preservam descontos discriminados; os antigos mantêm o total com indicação de detalhamento não registrado. O CSV bancário permanece com nove colunas.

O tipo `holerites` reutiliza fila, retenção e descarte de downloads. Cada pessoa terá um PDF com todas as linhas e pagadores preservados. Falhas individuais são registradas em `falhas.csv` seguro, inclusive quando nenhum PDF é gerado. Consulta, download e reprocessamento conservam suas permissões e exigem também `gerar_relatorio_edital` para holerites. A API PDF renderiza o documento, sem dados bancários. Plano e evidências: `codex/plans/peaad-holerites-folha-fechada.md`.

## Espelho de ponto: dias futuros identificados

Os espelhos de ponto do PEAAD, individuais e em lote, exibem todos os dias do mês. Datas após a emissão em Brasília ficam como **Dia futuro**, sem horário previsto, marcações ou apontamentos e fora dos totais. Cabeçalho, consultas de vínculos/faltas e observações indicam o corte de apuração, incluindo hoje. Meses passados mantêm o mês completo; mês futuro é recusado. Cada processamento de lote usa uma referência única para todos os bolsistas; uma nova tentativa captura nova referência. Folha de presença, pagamento, holerites e arquivos já gerados mantêm as regras atuais. Plano: `codex/plans/peaad-ajustes-relatorios-espelho-pagamento.md`.

## Comprovantes de entrega do PEAAD

Os downloads `GET /frente-de-trabalho/estoque/entregas/:id/comprovante` e `GET /frente-de-trabalho/edital/:id/beneficios/entregas/:entregaId/comprovante` reutilizam as permissões de consulta dos históricos. O módulo `ft-comprovantes` segue rotas → controller → caso de uso → contratos, com repositório Sequelize e gateway HTTP em infraestrutura. Apenas a API PDF renderiza o arquivo, sob demanda, sem armazená-lo. O backend mascara o CPF antes do envio e não envia custos ou dados bancários. Falhas retornam `502 / PDF_SERVICE_UNAVAILABLE`, sem modificar a entrega. A reemissão usa itens históricos, identificação atual e situação de estorno. Plano: `codex/plans/peaad-comprovantes-entrega.md`.

## Máscaras de CPF

A classe pura `CpfMask`, em `src/core/utils/cpf-mask.ts`, centraliza o mascaramento de respostas: `middleDigits` mantém o formato dos comprovantes (`***.234.567-**`) e `lastThreeDigits` mantém o das apresentações de Munícipes/Esportes (`********789`). Ela aceita CPF com ou sem pontuação, preserva zeros e oculta integralmente valores sem onze dígitos. Aplicar somente na saída minimizada, após a descriptografia; não usar em entidades, persistência, hashes, validação ou relatórios que exigem CPF completo. Plano: `codex/plans/mascara-cpf-compartilhada.md`.

## Lint e formatação

O backend segue o estilo do módulo `permission`: indentação de dois espaços,
aspas duplas, ponto e vírgula, vírgulas finais, largura de 80 caracteres e arquivos
UTF-8 com LF. `.editorconfig` auxilia os editores, `.gitattributes` preserva LF
nos checkouts e Prettier aplica a formatação.

- `npm run lint`: verifica JavaScript/TypeScript com ESLint, sem escrever arquivos
  e sem aceitar avisos.
- `npm run lint:fix`: aplica as correções automáticas do ESLint. Revise o diff.
- `npm run format`: aplica o padrão de formatação, incluindo `.sequelizerc`.
- `npm run format:check`: confere a formatação sem alterar arquivos.

O ESLint usa configuração flat, regras recomendadas de JavaScript/TypeScript e
globais Node; `.sequelizerc` é tratado como CommonJS. Prettier roda separadamente,
com `eslint-config-prettier` evitando conflitos. As verificações abrangem código,
testes, scripts e configurações, incluindo migrations e seeds. Dependências,
builds, cobertura, caches, arquivos de runtime e contratos gerados ficam fora.

Esta adoção não exige eliminar os `any` existentes nem habilita lint dependente
de tipos. Parâmetros contratuais sem uso são explicitamente prefixados com `_`;
projeções por rest podem remover campos internos sem consumir a variável
descartada. Variáveis locais comuns continuam sujeitas à checagem de uso.
`npm run check` mantém a validação TypeScript de `src` e scripts. O workflow Quality
também exige lint e formatação, além de arquitetura, tipos, cobertura e build.

Plano e evidências: [sap-eslint-padronizacao.md](codex/plans/sap-eslint-padronizacao.md).

## Benefícios mensais do PEAAD

O módulo `ft-beneficios` registra retiradas parciais na competência atual de Brasília, com trava por pessoa, edital, benefício e mês. Uma entrega reúne um ou vários benefícios e guarda seus nomes/descrições, responsável e data. Retornos em outra participação não liberam nova retirada no mesmo mês. O estorno é integral, justificado e auditado; não apaga a entrega e pode ocorrer após o encerramento.

`PERMITIR_RETIRADA_BENEFICIOS_APOS_ENCERRAMENTO=false` mantém a entrega restrita a ativos não vencidos em edital aberto/vigente. Se habilitada, quem teve ao menos um dia ativo na competência poderá retirar no mês atual mesmo após encerrar. Relatórios sempre consideram esse período efetivo, sem reduzir benefícios por faltas ou presumir entregas externas.

Sob `/frente-de-trabalho/edital`: `GET /:id/participacoes/:participacaoId/beneficios`, `POST /:id/participacoes/:participacaoId/beneficios/entregas`, `GET /:id/beneficios/entregas`, `POST /:id/beneficios/entregas/:entregaId/estornar` e `GET /:id/beneficios/relatorio[.csv]`. Entrega recebe somente `operacao_id` e `beneficio_ids`; estorno recebe `operacao_id` e `motivo`. Histórico filtra por participação e mês; relatório filtra por mês, nome/CPF completo, benefício e situação antes de paginar. CSV exporta todos os resultados filtrados.

A migration `20261109120000-ft-beneficios-entregas` cria cabeçalhos, itens históricos, cobertura vigente com chave única composta e operações idempotentes. A seed `20261109121000-ft-beneficios-permissions` insere quatro ações no catálogo `ft`, sem concessões: `consultar_entregas_beneficios`, `entregar_beneficios`, `estornar_entrega_beneficios` e `gerar_relatorio_beneficios`. Cadastro de benefícios permanece bloqueado após a primeira convocação. Sem efeitos em estoque ou folha.

Rotas/controllers recebem seis casos de uso, com factories nomeadas e a classe de domínio `BeneficiosPolicy`. A persistência usa os models Sequelize de entregas, itens, retiradas vigentes e operações; consultas específicas evitam carregar todo o edital. O histórico usa filtros/contagem/paginação pelo ORM; o relatório consulta somente o período pertinente. O mapper da aplicação trata CPF e snapshots criptografados. A unidade de trabalho conserva a trava edital → participação e a auditoria na mesma transação.

`npm run check` verifica `src` e também `scripts`, por meio de `check:scripts` / `tsconfig.scripts.json`, sem emitir scripts no build de produção. O CI já executa esse comando. O harness `npm run test:ft:db` inclui a integração dos models de benefícios em alvo descartável explícito. Plano e evidências: [peaad-beneficios-mensais.md](codex/plans/peaad-beneficios-mensais.md). Nenhuma migration ou seed foi aplicada à base corrente nesta entrega.

## Organização das dependências

Use Serviços como referência: rotas explícitas chamam controllers; factories compõem os serviços/casos de uso com contratos de repositório e adapters de `infra`. Domínio não importa DTOs da aplicação nem erros HTTP. Erros semânticos são traduzidos na aplicação para os contratos públicos existentes.

Workflow, estoque e fechamento usam unidades de trabalho tipadas. O callback recebe os repositórios e a escrita de auditoria da mesma transação, sem receber `Transaction`, models ou opções de consulta Sequelize. Somente os adapters conhecem o driver. Políticas recebem dados e permanecem puras. Não abra uma segunda transação em um repositório participante.

As rotas do PEAAD declaram schemas, guards e controllers por operação. Bodies rejeitam campos extras e coerção de tipos na fronteira Fastify; querystrings mantêm o tratamento anterior. Transporte PDF e armazenamento/ZIP são portas com adapters próprios.

Execute `npm run check:architecture`, `npm run check`, `npm run test:coverage`, `npm run build` e `npm run openapi:generate`. O verificador de imports e seus testes também fazem parte da CI. Integração SQL exige o opt-in para um schema descartável vazio descrito no guia FT; nunca use a base corrente. Inventário e evidências: [correcao-clean-architecture.md](codex/plans/correcao-clean-architecture.md).

API modular em Node.js 22, TypeScript, Fastify 5 e Sequelize/MariaDB. Registra autenticação, usuários, setores, roles, serviços, permissões, munícipes, Esporte, PEAAD - PROGRAMA EMERGENCIAL E ASSISTENCIAL DE AUXÍLIO DESEMPREGO e auditoria. A visão do ecossistema está no [README principal](../README.md).

## PEAAD centrado no edital

O fluxo de FT passa a ser **inscrição → convocação com reserva → ativação manual com pagamento**. Editais concentram suas configurações e listas de participantes. Esta versão exige instalação em base FT vazia e não converte os editais anteriores. A migration recusa bases FT populadas; nenhuma rotina apaga o banco automaticamente.

Consulte [docs/ft-edital-workflow.md](docs/ft-edital-workflow.md) para campos, permissões, contratos, restrições de alteração, implantação e integração real com banco descartável. O plano do backend fica em [codex/plans/ft-centrada-no-edital.md](codex/plans/ft-centrada-no-edital.md).

A revisão de UX dos editais mantém contratos e permissões existentes e acrescenta filtros de leitura: `fase=rascunho|aberto|encerrado` e `inscricoes_abertas=true` na listagem, e `grupo_status=encerrados` nas participações (concluído, cancelado, expirado e legado inativo). Os filtros e contagens são SQL, antes da paginação. Inscrições continuam sendo registros próprios, separados das participações e seus retornos.

O detalhe retorna `edicao` com `campos_bloqueados` (campo/motivo), `vagas_minimas` e `vigencia_minima`. A leitura e a atualização transacional reutilizam `edital-editing.policy.ts`; os metadados informam a interface e não autorizam alterações. Preenchimento inicial de idade máxima, abertura sem pré-cadastrar alocação e bloqueios financeiros permanecem preservados. Esta revisão não adiciona permissões, migrations ou seeds. Plano e evidências: [peaad-editais-ux-ui.md](codex/plans/peaad-editais-ux-ui.md). O harness descartável inclui `scripts/test-ft-editais-ux.ts` para filtros, contagens, metadados e retornos distintos.

Os comandos de Compose e os caminhos de componentes nas seções abaixo são relativos à raiz do workspace (`sap`), um nível acima deste diretório.

## Permissões por módulo/ação

A evolução para concessões por role, os contratos administrativos e o procedimento de migração/validação estão em [docs/permissions.md](docs/permissions.md). Diferenciação de acesso é feita criando/configurando outra role; não há exceções individuais.

Ecossistema web formado pela API principal, pelo frontend React e pelo serviço de geração de PDFs. O ambiente integrado usa MariaDB e pode ser iniciado pela raiz com Docker Compose.

## Componentes

| Componente         | Tecnologia                                  | Porta no desenvolvimento | Saúde               |
| ------------------ | ------------------------------------------- | -----------------------: | ------------------- |
| `front_prefeitura` | React 18, Vite e Nginx                      |                     3001 | `/`                 |
| `sap_prefeitura`   | Node.js 22, TypeScript, Fastify e Sequelize |                     3000 | `/health`, `/ready` |
| `api_PDF`          | Node.js 22, TypeScript e Fastify            |                     3002 | `/health`, `/ready` |
| `db`               | MariaDB 10.11                               |     somente rede interna | healthcheck nativo  |

O Nginx do frontend encaminha `/api/*` para `/api/v2/*` na API principal. A API principal acessa a API PDF internamente por `http://api_pdf:3002/api/v1`. O projeto `setores_api` não faz parte do ecossistema mantido.

## Pré-requisitos

- Docker com Compose v2 para executar o ecossistema completo; ou
- Node.js 22 LTS, npm 10 ou superior e MariaDB 10.11 para execução nativa.

Use `npm ci` em todos os projetos. Os arquivos `.nvmrc` e `.node-version` na raiz fixam a versão principal do Node.js.

## Início rápido com Docker

1. Copie `.env.example` para `.env` e substitua todos os valores `change-*`.
2. Inicie o ambiente:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build --wait
```

3. Acesse o frontend em `http://localhost:3001`.

O override de desenvolvimento publica as APIs em `http://localhost:3000` e `http://localhost:3002`. O banco não é publicado no host. Em uma execução sem o override, somente o frontend é exposto:

```bash
docker compose -f docker-compose.yml up --build --wait
```

Para encerrar sem apagar dados:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml down
```

Os volumes `sap-prefeitura_db_data` (banco) e `sap-prefeitura_ft_report_data` (ZIPs de relatórios) são persistentes. Não use `down --volumes` em ambientes com dados que devam ser preservados.

## Variáveis de ambiente

O arquivo `.env.example` da raiz contém as variáveis consumidas pelo Compose. Cada aplicação também mantém seu próprio exemplo:

- `sap_prefeitura/.env.example`: banco, JWT, bootstrap administrativo, SMTP, CORS, proxy confiável e API PDF;
- `api_PDF/.env.example`: chave do serviço, SMTP, CORS e porta;
- `front_prefeitura/.env.example`: modo do frontend e base URL da API.

Nunca versione `.env` ou credenciais reais. Em produção, use segredos longos e aleatórios, origens CORS explícitas e proxies confiáveis restritos.

## Execução nativa

Instale as dependências em cada projeto:

```powershell
cd sap_prefeitura
npm ci
cd ../api_PDF
npm ci
cd ../front_prefeitura
npm ci
cd ..
```

Crie um `.env` a partir do exemplo de cada diretório. Com MariaDB disponível e as URLs apontando para `localhost`, execute em terminais separados:

```bash
cd sap_prefeitura
npm run dev
```

```bash
cd api_PDF
npm run dev
```

```bash
cd front_prefeitura
npm run dev
```

O Vite usa a porta fixa `5173`; o proxy encaminha `/api/*` para `http://localhost:3000/api/v2/*`.

## Banco, migrations e seeds

O container da API executa migrations pendentes antes de iniciar. Na execução nativa, use os comandos abaixo em `sap_prefeitura`:

```bash
npm run migrate
npm run seed
```

Reversões disponíveis:

```bash
npm run migrate:undo
npm run seed:undo
```

Toda alteração de banco deve possuir migration reversível e teste correspondente. Não apague volumes ou migrations para contornar falhas.

Em bases existentes, aplique somente os seeds necessários à atualização. A migração de permissões pode recusar rollback que perderia concessões granulares; consulte [docs/permissions.md](docs/permissions.md) antes de reverter.

## Modelo do PEAAD

- Bolsistas referenciam `municipes` por `municipe_uuid`; dados pessoais vêm do munícipe e dados bancários ficam em `payment_info`.
- Vínculos com edital concentram datas, estado, local de trabalho, pagador e turno. O turno possui snapshot para preservar nome e horários históricos.
- Inscrição exige nascimento cadastrado, idade de 18 anos até o limite inclusivo informado no edital e as declarações de elegibilidade. Banco é exigido somente na ativação. Convocação reserva vaga, pagador, local, turno e início.
- Retorno ao mesmo edital depende do parâmetro e respeita o mês seguinte ao encerramento. Participação anterior em outros editais tem parâmetro próprio; nunca se permite convocação/atividade simultânea.
- Ocorrências pertencem ao vínculo histórico. Faltas são informativas por padrão (`DESCONTAR_FALTA = false`); relatórios consideram as janelas dos vínculos no período solicitado.

Consulte os planos de [migração para munícipes](../codex/plans/37-migracao-para-municipes.md), [cadastro parte II](../codex/plans/39-cadastro-parte-ii.md) e [pagadores](../codex/plans/pagadores-crud-e-vinculo.md).

## Relatórios em lote

O PEAAD pode solicitar a geração assíncrona de espelhos de ponto ou folhas de presença dos bolsistas vinculados a um edital no mês informado. A API principal consulta os dados, solicita cada PDF à `api_PDF`, cria um ZIP e o disponibiliza na aba **Downloads** do frontend. O campo `tipo` distingue `espelhos_ponto` e `folhas_presenca`.

### Fila e worker

A fila não usa BullMQ ou Redis. A tabela `ft_relatorio_arquivos` no MariaDB é a fonte persistente de verdade. Um evento em memória apenas desperta o worker imediatamente; o polling a cada cinco segundos garante que pedidos sejam encontrados mesmo após reinicialização ou perda do evento.

O ciclo de estados é:

```text
aguardando -> processando -> concluido -> excluido
                         \-> erro -> aguardando (nova tentativa)
```

- Apenas um lote é processado por instância, com até quatro chamadas simultâneas à API PDF.
- A captura do lote e a reserva do download são atômicas.
- Lotes presos em `processando` por mais de 30 minutos voltam para `aguardando`.
- Se parte dos PDFs falhar, o ZIP é concluído com os arquivos gerados e um `falhas.csv`.
- Se nenhum PDF for gerado, o lote termina como `erro` e pode ser reenviado.
- O ZIP é removido depois do primeiro download concluído. Lotes concluídos há mais de sete dias são removidos na limpeza periódica, executada a cada 24 horas; o registro permanece como `excluido` para histórico.

`runtimeWorkers` é uma opção interna do registro da aplicação. Workers e schedulers iniciam por padrão; passar `runtimeWorkers: false` impede a criação de timers e tarefas em segundo plano, principalmente em testes. Essa opção não é uma variável de ambiente nem desativa as rotas HTTP.

### Armazenamento

`FT_REPORT_ARCHIVE_DIR` define o diretório privado dos ZIPs. Em produção a variável é obrigatória e está documentada no `.env.example`. Os Composes integrado e isolado definem `/var/lib/sap/ft-reports`, montado no volume persistente `ft_report_data`. O caminho físico nunca é retornado pela API.

Na execução nativa em desenvolvimento, a ausência da variável usa `sap_prefeitura/storage/ft-reports`. O diretório deve ser gravável pelo usuário da aplicação. Com múltiplas instâncias, todas precisam compartilhar o mesmo volume; armazenamento local isolado não permite que outra instância entregue o arquivo.

### Rotas protegidas

Prefixo de todas as rotas abaixo: `/api/v2/frente-de-trabalho/relatorio`.

| Método e rota                      | Finalidade                                             | Ação no módulo `ft`         |
| ---------------------------------- | ------------------------------------------------------ | --------------------------- |
| `POST /edital/:id/espelhos-ponto`  | Cria o lote de espelhos e retorna `202`.               | `solicitar_espelhos_ponto`  |
| `POST /edital/:id/folhas-presenca` | Cria o lote de folhas e retorna `202`.                 | `solicitar_folhas_presenca` |
| `GET /downloads`                   | Lista lotes ainda não excluídos, com `page` e `limit`. | `consultar_downloads`       |
| `GET /downloads/:id`               | Baixa uma vez o ZIP concluído.                         | `baixar_relatorio`          |
| `POST /downloads/:id/retry`        | Recoloca um lote com erro em `aguardando`.             | `reprocessar_relatorio`     |

As solicitações de lote recebem `{ "mes": "2026-10" }` e respondem com `{ "arquivo": ... }`. Todas as rotas exigem JWT, `ft:acessar`, visibilidade do serviço para o setor e a ação específica. A listagem é compartilhada entre usuários com `ft:consultar_downloads`, sem filtro por solicitante.

### Recuperação e limitação atual

A tabela principal registra o progresso agregado (`total_bolsistas`, `total_gerados` e `total_falhas`), mas não mantém checkpoint individual por bolsista. Se a aplicação cair durante a geração, o lote é recuperado e recomeça desde o primeiro bolsista; PDFs produzidos antes da queda podem ser solicitados novamente. O processamento continua idempotente no resultado final porque o ZIP temporário só é promovido depois de concluído.

Para retomar exatamente do ponto da queda e identificar o bolsista em processamento, será necessário introduzir uma tabela filha de itens do lote, com um estado e um PDF temporário por bolsista. Essa retomada granular não faz parte da implementação atual.

## Verificações locais

API principal:

```bash
cd sap_prefeitura
npm run check
npm test
npm run test:coverage
npm run build
npm run openapi:generate
```

API PDF:

```bash
cd api_PDF
npm test
npm run test:coverage
npm run build
```

Frontend:

```bash
cd front_prefeitura
npm run typecheck
npm run lint
npm test
npm run test:coverage
npm run build
npm run bundle:check
```

Execute cada grupo a partir da raiz do workspace, em terminais separados. O workflow `.github/workflows/quality.yml` não está presente nesta cópia; valide localmente sem presumir execução em CI.

O contrato SAP canônico é `sap_prefeitura/contracts/sap.openapi.json`, relativo à raiz do workspace. Depois de atualizar os contratos das APIs, execute `npm run contracts:generate` no frontend. Os harnesses de banco e runtime de permissões exigem banco descartável e opt-in explícito; a preparação está em [docs/permissions.md](docs/permissions.md).

## Autenticação e segurança

- O access token é aceito exclusivamente em `Authorization: Bearer <token>`.
- O refresh token permanece em cookie HttpOnly.
- Tokens em query string são rejeitados.
- Rate limits específicos protegem autenticação e rotas públicas.
- Swagger e recursos de desenvolvimento não ficam disponíveis em produção.

Consulte a [auditoria de segurança](SECURITY_AUDIT.md) e o [guia de permissões](docs/permissions.md). `/metrics` exige `Authorization: Bearer <METRICS_TOKEN>` e retorna `503` sem configuração ou `401` para token ausente/incorreto. As APIs propagam `X-Request-Id`; use o identificador para correlacionar falhas. A coleta Prometheus/Grafana está descrita no [guia de monitoramento](../monitoring/README.md).

## Diagnóstico

Confira o estado dos serviços e seus logs:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml ps
docker compose -f docker-compose.yml -f docker-compose.dev.yml logs sap api_pdf app db
```

Valide prontidão diretamente no desenvolvimento:

```bash
curl http://localhost:3000/ready
curl http://localhost:3002/ready
```

- Se `db` não ficar saudável, revise as quatro variáveis `DATABASE_*` e os logs do MariaDB.
- Na API principal, se `/health` responder e `/ready` falhar, verifique as dependências. Na API PDF, `/ready` verifica templates e renderização sintética em memória.
- Se o frontend não alcançar a API, confirme que o serviço Compose se chama `sap` e que o proxy recebe requisições sob `/api/`.
- Se a API principal não iniciar, confirme migrations, `DATABASE_URL`, `SECRET_KEY`, `JWT_KEY` e as credenciais de bootstrap. `JWT_KEY` assina os tokens; `SECRET_KEY` protege os dados e deve ser uma chave independente. Os Composes recusam a configuração sem `JWT_KEY`.

## Documentação do trabalho

- [Planos técnicos](../codex/plans/): escopos e critérios das mudanças.
- [Quadro de protocolo](../codex/protocolo/kamban.md) e [runbook operacional](../codex/protocolo/runbook.md).
- [Auditoria de segurança](SECURITY_AUDIT.md) e [permissões](docs/permissions.md).
- [Frontend](../front_prefeitura/README.md) e [API PDF](../api_PDF/README.md).

## Extensão: idade máxima por edital e exceções — 2026-10-22

- [x] `idade_maxima` inteira, obrigatória na criação, sem valor padrão e inclusiva. Idade mínima mantida em 18 anos; nascimento vem do munícipe. Referência: data da inscrição e início da convocação/ativação.
- [x] Editais existentes preservados com limite nulo, bloqueando novas inscrições, convocações e ativações até o preenchimento explícito. O primeiro preenchimento é permitido mesmo após convocação; alterações posteriores ficam bloqueadas após a primeira convocação.
- [x] Rotas `POST /:id/inscricoes/excecao` e `POST /:id/inscricoes/:inscricaoId/convocar-excecao`, com permissões independentes `cadastrar_inscricao_excecao` e `convocar_inscrito_excecao`. Justificativa obrigatória de 3–1000 caracteres.
- [x] Autor, data e justificativa persistidos por etapa e em evento transacional. Só a convocação excepcional autoriza sua ativação posterior quanto ao máximo etário e histórico/retorno. O cadastro excepcional não autoriza convocação comum.
- [x] Exceção libera máximo etário, histórico em outros editais e retorno ao mesmo edital, inclusive no mesmo mês. Inscrição excepcional admite somente após o prazo final; nunca antes da abertura.
- [x] Mantidos: edital aberto/vigente, declarações, residência, idade mínima, inscrição única por pessoa/edital, bloqueio de convocação/atividade simultânea, vagas/capacidade e banco na ativação. Encaixe continua liberando apenas o prazo final.
- [x] Migração incremental `20261022130000-ft-idade-excecoes` e seed idempotente `20261022131000-ft-exception-permissions`, sem concessões automáticas. Rollback recusa perder limites ou autorizações existentes.
- [x] Interface PrimeReact com limite editável, erro vermelho e Confirmar desabilitado para idade/nascimento inválidos, seleção preservada ao buscar/paginar e botões de exceção por permissão. Limite já configurado fica desabilitado após convocação.
- [x] Removidas as constantes globais de idade, duplicidade e retorno; consumidores usam a política do edital. `DESCONTAR_FALTA = false` permanece global.
- [x] OpenAPI/tipos gerados e READMEs atualizados. Testes unitários, autorização HTTP, seed e integração SQL cobrem as regras; Chromium cobre desktop/mobile e o fluxo real de inscrição, exceção, convocação e ativação bancária.

Validação SQL e HTTP feita em instância MariaDB 11.8.2 isolada, loopback:33318, schemas descartáveis com sufixo `_ft_test`; nenhuma migration/seed aplicada à base corrente. Compatibilidade do ambiente alvo Node 22/MariaDB 10.11 ainda deve ser conferida na implantação.

### Ajuste de abertura e local de trabalho — 2026-10-22

O edital pode ser aberto sem cadastrar pagadores, turnos ou locais previamente. Na convocação comum ou excepcional e na alteração da reserva, pagador e turno permanecem selecionáveis e o local é texto livre obrigatório, de até 255 caracteres. A API recebe `local` em vez de `local_id`; o texto é preservado na participação e nos relatórios. Locais antigos são preservados, sem necessidade de migration para esta alteração. As capacidades de pagador e as vagas do edital continuam verificadas na convocação e na ativação.

## Prorrogação pelo período do edital — 2026-10-23

A prorrogação usa integralmente prorrogacao_meses do edital, contando do término atual da participação. O novo término é a menor data entre esse cálculo e o último dia de vigência do edital; o ajuste para fim de mês e o horário de Brasília são preservados. Exemplo: término em 31/10 e período de 3 meses, com edital até 31/12, resulta em 31/12.

POST /:id/participacoes/:participacaoId/prorrogar recebe {}. O cliente não escolhe meses nem a data final; campos adicionais são rejeitados. A interface apenas confirma o período cadastrado e informa o limite final. O campo do edital passa a se chamar “Período de prorrogação (meses)”.

Continua sendo uma única prorrogação manual, para participação ativa e não vencida em edital aberto/vigente. Período zero desabilita a ação. Se a participação já alcança o fim do edital, a operação é recusada sem alterar o vencimento, consumir a prorrogação ou gravar evento de sucesso. Permissão e auditoria transacional permanecem; nenhuma migration é necessária. Publicar frontend e backend compatíveis juntos por causa da mudança do corpo da operação.

## Declarações afirmativas na inscrição — 2026-10-23

Na inscrição comum, por encaixe ou por exceção, as declarações obrigatórias começam desmarcadas: desemprego, ausência de renda, ausência de benefício da Previdência Social, vulnerabilidade atestada e aceite. Cada pendência aparece em vermelho, com mensagem acessível; Confirmar permanece desabilitado até todas serem confirmadas e a seleção/idade serem válidas. A data de residência e as justificativas continuam sujeitas às validações existentes. Vínculo familiar permanece informativo e não bloqueia a inscrição.

A interface apresenta “Não possui renda de qualquer natureza” e “Não recebe benefício da Previdência Social”. Marcar essas declarações envia possui_renda=false e recebe_previdencia=false; o contrato e as regras do backend permanecem os mesmos. O detalhe interpreta os booleanos antigos conforme o novo texto e mostra “Não informado” para respostas ausentes, sem presumir confirmação. Nenhuma migration, seed ou permissão nova é necessária.

## Nome do programa PEAAD — 2026-10-26

O programa passa a ser identificado como **PEAAD - PROGRAMA EMERGENCIAL E ASSISTENCIAL DE AUXÍLIO DESEMPREGO** nos títulos e no catálogo; notificações e espaços compactos usam **PEAAD**. O nome completo permite quebra de linha em desktop/mobile.

A migration `20261026120000-rename-ft-service-peead` atualiza somente `services.name` do módulo `ft`, preservando ID, URL, categoria, visibilidade, permissões e vínculos. O seed inicial já usa o nome completo para novas instalações; repetir o seed não substitui a migration em bancos existentes. O rollback só reverte o nome quando ainda corresponde ao nome definido pela migration.

Rotas `/frente-de-trabalho`, módulo `ft`, ações, arquivos, tabelas e códigos técnicos permanecem compatíveis. Tags descritivas do OpenAPI usam PEAAD. Auditorias históricas e PDFs já gerados não são reescritos; não foi encontrada a denominação anterior nos geradores de PDF. A migration deve ser aplicada pelo procedimento normal de implantação; não foi executada, nem foi executado seed na base corrente.

## CSV e fechamento mensal da folha do PEAAD

Em **Relatórios / Downloads → Pagamento CSV**, selecione o mês e confira participantes, dados bancários, totais e alertas. Enquanto a competência estiver **Em aberto**, não será possível baixar o CSV. Usuários com `ft:gerar_relatorio_edital` e `ft:fechar_folha_pagamento` poderão fechar o mês atual ou anterior após confirmação irreversível. Alertas cadastrais não impedem o fechamento; folhas vazias exigem a mesma confirmação e preservam CSV vazio.

Depois do fechamento, a tela mostra responsável e data, e **Baixar CSV** devolve o arquivo preservado, sem recálculo. Não há reabertura, complementares, importação ou exceção financeira. Inscrições continuam permitidas; convocações e ativações cujo período alcance mês fechado ficam bloqueadas, inclusive nas modalidades excepcionais. Faltas e ocorrências não podem ser incluídas ou excluídas no mês fechado. Prorrogações verificam somente o período acrescentado; cancelamentos, conclusões e encerramento manual verificam o intervalo financeiro alterado. Meses abertos continuam operáveis. Expirações automáticas previstas não reescrevem folhas fechadas.

A folha mantém exatamente nove campos separados por ponto e vírgula, sem títulos, grupos, totais ou linhas em branco:

`Numero Banco;Agencia;Digito;Conta;Digito da Conta;Nome Credor;Valor;DATA do pagamento;CPF do Credor`

Valor líquido em centavos inteiros (900,00 → 90000; 900,01 → 90001; zero → 0), CPF numérico com zeros preservados e dados bancários textuais, incluindo dígitos alfabéticos. Data DDMMAAAA usa o dia do edital no mês escolhido, limitado ao último dia válido. Campos com delimitador, aspas ou quebras de linha usam escape CSV. Cálculos proporcionais e linhas de múltiplos pagadores permanecem; meses de borda usam o intervalo dentro da vigência. Relatórios de faltas, presença e PDFs não mudam.

Contratos sob `/frente-de-trabalho/relatorio/edital/:id`: `GET /previa` para o mês completo; `GET /fechamento?mes=AAAA-MM`; `POST /fechamento` com `{ mes, versao }`; download CSV na rota existente, exigindo mês completo fechado. Alterações após a conferência retornam 409 e exigem nova conferência antes de fechar. Consultas e download usam `gerar_relatorio_edital`. Nenhuma atualização por foco ou consulta periódica foi adicionada.

Na implantação, executar pelo procedimento habitual a migration `20261028140000-ft-fechamento-mensal` e a seed `20261028141000-ft-fechamento-permission`. A seed é idempotente e não concede permissões automaticamente: habilite o novo checkbox nos perfis autorizados. Snapshots criptografados, unicidade por edital/mês e auditoria transacional preservam o fechamento. Nenhuma migration ou seed foi aplicada à base corrente durante esta implementação.

Meses antigos permanecem abertos até fechamento explícito. Fechamento registra a folha emitida, não confirmação bancária; o sistema não identifica arquivos externos anteriormente utilizados. Plano e evidências: [codex/plans/peaad-fechamento-folha.md](codex/plans/peaad-fechamento-folha.md).

## Correção da sigla — 2026-10-27

A sigla correta é **PEAAD**, mantendo o nome completo PROGRAMA EMERGENCIAL E ASSISTENCIAL DE AUXÍLIO DESEMPREGO. Interface, seed inicial, tags OpenAPI, testes e documentação usam a nova sigla. A migration incremental `20261027120000-rename-ft-service-peaad` atualiza somente o nome do serviço de módulo `ft`, sem mudar IDs, permissões ou rotas. A migration anterior e seus testes permanecem históricos. Nenhuma migration ou seed foi aplicada à base corrente.

## Melhorias operacionais do PEAAD - 2026-10-27

- Inscrições, convocados e participantes: busca pelo nome atual do munícipe ou CPF completo (com ou sem máscara), filtros combinados de situação, pagador, turno e modalidade de exceção. O backend filtra e conta antes de paginar; o CPF usa o hash existente. O detalhe conserva o nome original da inscrição. Os seletores de pagador e turno respeitam as permissões existentes de consulta desses cadastros, com busca remota e paginação.
- **Pagamento CSV** abre a conferência mensal. A versão conferida é validada no fechamento; o download exige folha fechada e retorna o CSV preservado. Consulte a seção de fechamento mensal.
- Participações ativas destacam vencimento entre hoje e 30 dias, inclusive; vencidos aguardando processamento aparecem separadamente. Convocados mostram início previsto e dias de reserva contados da criação, com destaque a partir de 7 dias. Não há cancelamento automático da reserva por esse aviso.
- A confirmação de prorrogação mostra o término exato calculado pelo backend, respeitando o período cadastrado, uma única prorrogação e o último dia do edital. O motivo da indisponibilidade aparece na lista.
- **Histórico** apresenta eventos de todas as tentativas da inscrição no mesmo edital, com responsável, data e motivo; marcos antigos incompletos indicam explicitamente a informação ausente. Não inclui questionários, dados bancários ou conteúdo de faltas/ocorrências.
- Formulários consultam pré-validações somente de leitura ao abrir e alterar campos. Pendências bloqueiam Confirmar, sem gravar dados ou reservar vagas; respostas antigas são ignoradas. A confirmação continua validando disponibilidade e permissões no servidor, dentro da transação. Indisponibilidade da consulta auxiliar permite tentar a confirmação normal, sujeita a todas as validações do servidor.
- Não há atualização automática por foco ou consulta periódica. Os atrasos de 300 ms servem somente para agrupar digitação.

Os contratos de histórico e pré-validação mantêm as permissões das respectivas operações. Para a folha mensal, consulte os contratos e a nova permissão descritos na seção de fechamento.

Na implantação do backend, aplicar pelo procedimento habitual a migration incremental `20261028120000-ft-workflow-timeline-index`, que acrescenta o índice `(edital_id,recurso_id,createdAt,id)` aos eventos. Encerramentos futuros, manuais e do scheduler, registram evento por participação na mesma transação. Nenhuma migration ou seed foi aplicada a base corrente. Plano e evidências: [codex/plans/peaad-melhorias-fluxo.md](codex/plans/peaad-melhorias-fluxo.md).

## Estoque e entregas de EPI do PEAAD

O estoque é compartilhado entre os editais e fica em **PEAAD → Estoque** (`/services/:id/ft-app/estoque`). O acesso usa `ft:consultar_estoque` e independe de consultar editais. A interface usa PrimeReact e não adiciona atualização por foco ou consultas periódicas.

Cadastre o item, seus tamanhos, custos e entradas iniciais no mesmo formulário. Cada variação é criada com saldo zero e suas entradas são registradas na mesma transação. Ajustes e estornos mantêm justificativa e histórico; o saldo não é editado diretamente no cadastro.

**Entregar EPI** inclui uma unidade de cada tipo ativo marcado como EPI, escolhendo um tamanho por tipo. O kit é integral, não permite falta de itens/saldo e fica limitado a um kit não estornado por participação. Reposições são feitas por **Entrega individual**, que também permite itens não EPI, quantidade positiva e exige justificativa. Convocados e ativos não vencidos podem receber, desde que o edital esteja aberto e vigente.

Entregas preservam itens, tamanhos, custos unitários e total em centavos, além de participação, responsável e data definidos pelo servidor. Não podem ser editadas ou excluídas. **Estornar entrega** exige ação própria e justificativa; devolve todas as quantidades, preserva a entrega original e permite novo kit se a participação continuar elegível. Pode ocorrer mesmo após encerramento do edital/participação. O estoque não modifica a folha de pagamento.

API sob `/frente-de-trabalho/estoque`: CRUD `/itens` e `/itens/:id/variacoes`; consulta `/variacoes/:id`; entradas/ajustes `POST /variacoes/:id/{entradas,ajustes}`; consultas paginadas de `/movimentacoes`, `/destinatarios` e `/entregas`; conferência `GET /previa/:id` (participação); `POST /entregas/{kit,individual}`; detalhe `GET /entregas/:id`; estorno `POST /entregas/:id/estornar`. Edição/exclusão de variação usa `/itens/:itemId/variacoes/:id`.

Toda mutação exige `operacao_id` UUID. Repetir a mesma operação devolve o resultado original sem nova baixa; reutilizar a chave com dados/autor/operação diferentes retorna 409. Entregas recebem `participacao_id`, `versao` da prévia e `itens: [{ variacao_id, quantidade }]`; individual também recebe `justificativa`. Alterações do catálogo/custos exigem nova conferência. Ajustes/estornos também recebem `justificativa`. Saldo, autor, datas e custo interno não são aceitos como campos de bypass.

Persistência: itens, variações com tamanho normalizado único por item, entregas, itens entregues, movimentações e operações idempotentes. Uma linha de controle serializa escritas do estoque e versiona o catálogo; entregas/estornos primeiro travam edital e participação na mesma ordem do fluxo existente. Baixas, snapshots, idempotência e auditoria são persistidos na mesma transação. Há unicidade SQL para kit vigente por participação.

Na implantação, aplicar `20261103120000-ft-estoque-epi` e executar a seed `20261103121000-ft-estoque-permissions`. A seed é idempotente, preserva concessões e não concede ações automaticamente. Os novos checkboxes do módulo `ft` são: `consultar_estoque`, `cadastrar_item_estoque`, `editar_item_estoque`, `excluir_item_estoque`, `registrar_entrada_estoque`, `ajustar_estoque`, `entregar_kit_epi`, `entregar_item_estoque`, `consultar_entregas_estoque`, `estornar_entrega_estoque`. Destinatários, prévia e entregas também exigem `consultar_vinculos`.

Nenhuma migration ou seed foi aplicada à base corrente. Plano e evidências: [codex/plans/peaad-estoque-epi.md](codex/plans/peaad-estoque-epi.md).

## Simplificação do estoque — UX/UI

O PEAAD possui abas principais **Editais | Estoque**, respeitando as permissões e as URLs existentes. Quem consulta apenas estoque entra diretamente nessa aba. Filtros, páginas e seleções permanecem ao alternar; não há consulta automática por foco nem carregamento global adicional.

O estoque possui **Itens | Entregas | Movimentações**. A lista mostra tamanhos ativos e saldo total, busca por nome e filtros adicionais recolhíveis. **Cadastrar item** reúne nome, EPI, tamanhos, custos e quantidades iniciais em uma confirmação. Sem permissão de entrada, o cadastro permanece disponível com saldo zero.

Detalhes e manutenção ficam em painel lateral único, com cartões no celular. **Repor estoque** usa o item/tamanho selecionado; **Corrigir saldo** permite Adicionar/Retirar com quantidade positiva, justificativa e saldo previsto. Edição, inativação e estorno ficam em menus de ações secundárias.

**Nova entrega** reúne **Kit completo de EPI** e **Item avulso**, mostrando progressivamente destinatário, itens e resumo. A busca usa AutoComplete remoto por nome/CPF. Apenas uma variação ativa com saldo permite seleção automática; múltiplos tamanhos exigem escolha explícita. O histórico admite busca por nome/CPF antes da paginação. Estorno exige uma justificativa própria, inicialmente vazia.

Novo contrato: `POST /frente-de-trabalho/estoque/itens/cadastro-completo` recebe `{ operacao_id, nome, epi, tamanhos: [{ tamanho, custo_unitario, quantidade_inicial }] }`, com 1–100 tamanhos. Quantidade inicial é opcional e assume zero. Exige `cadastrar_item_estoque` e, se alguma quantidade for positiva, também `registrar_entrada_estoque`. Retorna o item e `variacoes` com custos/saldos criados. Item, tamanhos, entradas, auditoria e idempotência usam uma única transação. Falhas não deixam cadastro parcial.

A listagem de itens acrescenta `tamanhos_ativos` e `saldo_total` dos tamanhos ativos do item; o histórico aceita `search` por nome ou CPF completo. Os endpoints anteriores permanecem compatíveis. Este ajuste não cria permissões, migrations ou seeds; as do módulo de estoque continuam necessárias na implantação. Nenhuma migration ou seed foi aplicada à base corrente.

Plano e evidências: [codex/plans/peaad-estoque-ux-ui.md](codex/plans/peaad-estoque-ux-ui.md).

## Correções operacionais e de sessão

O [guia de bootstrap](docs/bootstrap-banco-novo.md) descreve as 46 migrations e 13 seeds existentes, a restrição de FT vazia e os limites da CI. Migrations/seeds não foram aplicadas ao banco corrente durante estas correções.

Banco e cookie de refresh compartilham 30 minutos, renovados em cada refresh. Access token mantém 15 minutos. Logs de erro usam a rota normalizada; query strings não são registradas. Status operacionais 400–599 são preservados, inclusive 502/503; exceções inesperadas retornam 500 e mensagens 5xx permanecem genéricas.

A prontidão verifica MariaDB e `/ready` da API PDF ao iniciar e a cada 30 segundos. Resultados são compartilhados por 30 segundos e deixam de ser válidos após 60 segundos; cada dependência tem limite de 2 segundos. O scrape de `app_ready` não executa probes. A instrumentação central de consultas registra sucesso, falha e duração, sem SQL/parâmetros nos labels. Os healthchecks consultam `/ready`; `/health` mede somente o processo.

Evidências desta entrega e a limitação do bootstrap histórico: [validação operacional](docs/operational-corrections-validation.md).
