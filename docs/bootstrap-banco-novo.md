# Instalação e bootstrap do banco

Esta documentação descreve a sequência presente no código. São 46 migrations e 13 seeds; a CI atual não provisiona um banco real. Não confunda os testes de migrations com doubles com execução SQL.

## Instalação nova

1. Prepare um banco MariaDB 10.11 separado e vazio e configure `DATABASE_URL`. Na execução nativa, configure também `NODE_ENV`, chaves independentes `SECRET_KEY`/`JWT_KEY`, SMTP, CORS, `PDF_API_URL` e diretório privado para relatórios conforme `.env.example`.
2. Defina `BOOTSTRAP_ADMIN_EMAIL` e `BOOTSTRAP_ADMIN_PASSWORD`. Em produção são obrigatórios para criar o primeiro administrador. Fora de produção existe fallback `admin@admin.com` / `admin`; prefira credenciais explícitas.
3. Com Node 22 e dependências instaladas (`npm ci`), execute neste diretório `npm run migrate` e depois `npm run seed`. Ambos compilam o projeto antes de usar o Sequelize CLI. A ordem das migrations e seeds é a ordem dos nomes dos arquivos.
4. Confira o estado com `npx --no-install sequelize-cli db:migrate:status`. Inicie o SAP e a API PDF e valide `/ready`, login e permissões de um usuário de teste.

No container SAP, o comando de inicialização executa migrations antes de iniciar o HTTP. Seeds não rodam automaticamente. Depois de conferir a configuração e o alvo, execute a seed em `/app` com `npx --no-install sequelize-cli db:seed:all`. Não imprima credenciais ou URLs de banco em logs.

A seed administrativa conserva um administrador ativo existente e não redefine sua senha. As seeds de novas ações não concedem permissões automaticamente. Consulte o catálogo e configure os perfis autorizados.

## Banco existente

Antes de qualquer execução, confira migrations aplicadas, backup restaurável e compatibilidade das alterações pendentes. `20261022120000-ft-edital-workflow` exige `edital` vazia, recusa a conversão de editais populados e não autoriza reset ou limpeza automática. Outras migrations incluem normalização de dados legados; revise-as no contexto do banco de destino. A instalação não usa uma linha base de sete migrations.

Não use `down --volumes`, `sync({force:true})` ou exclusão de tabelas para resolver incompatibilidades. Rollbacks com folhas fechadas e outros dados preservados podem ser recusados; prefira correção incremental revisada.

## Verificações

A CI do SAP executa lint, formatação, arquitetura, tipos, cobertura e build. Integração SQL é uma etapa separada, exclusivamente em schema descartável e com as proteções descritas em [permissões](permissions.md) e [workflow FT](ft-edital-workflow.md). Este guia não declara validação em produção nem execução automática de bootstrap real em CI.

## Limitação observada nesta entrega

O harness de bootstrap completo em MariaDB 10.11 descartável falhou na primeira passagem por `20261015132000-add-turno-snapshot-to-vinculos`, com `ER_BAD_FIELD_ERROR`. Reexecutar essa migration isoladamente no mesmo schema passou; isso não comprova a instalação completa. Nenhuma migration foi alterada. Veja [evidências e limites](operational-corrections-validation.md) antes de planejar uma instalação nova.
