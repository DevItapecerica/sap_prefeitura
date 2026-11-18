# Revisão de segurança e operação

Revisão do código em 17/11/2026. Escopo: autenticação, tratamento de erros, observabilidade e integração dos componentes mantidos. Esta revisão não é um pentest nem prova da configuração de produção.

## Controles presentes

- Access token por `Authorization: Bearer`; refresh em cookie HttpOnly, SameSite=Lax, Path=/api e Secure em produção. A duração renovável do refresh é 30 minutos tanto no banco quanto no cookie; access token de 15 minutos.
- Permissões por módulo/ação, role e setor atuais, com negação por ausência de concessão. Consulte [permissões](docs/permissions.md).
- Rate limits no SAP e origens CORS configuráveis. Proxies confiáveis são definidos por ambiente.
- Logs de erro usam rota normalizada, método, status e request ID, sem query string. O logger mantém redaction de headers e campos sensíveis conhecidos. Exceções técnicas podem exigir revisão adicional se novos adapters incluírem dados pessoais em mensagens.
- Respostas 5xx têm mensagem genérica; erros operacionais preservam status, incluindo 502/503. A API PDF não devolve detalhes internos de renderização ao cliente.
- `/metrics` exige token dedicado. Labels operacionais não incluem SQL, parâmetros, CPF ou IDs pessoais. `/ready` mede dependências e renderização sintética; `/health` mede somente o processo.
- Inicialização do SAP por container executa migrations; seeds são explícitas. Há proteção contra conversão automática de editais FT populados e contra determinados rollbacks destrutivos.

## Limites e configuração

A API PDF exige `API_KEY` na configuração, mas as rotas de renderização não validam a chave nem possuem rate limit. Esse comportamento permanece fora do escopo desta correção. Rede, exposição de portas e os documentos legados em `/ft` dependem da implantação existente.

O bootstrap do primeiro administrador exige credenciais explícitas em produção. Fora de produção há fallback `admin@admin.com` / `admin`; o exemplo recomenda credenciais explícitas. Uma seed não redefine a senha de um administrador ativo existente.

A stack de monitoramento apresenta alertas nos painéis e não envia notificações. Os runbooks estão em `codex/protocolo/runbook.md`, relativos à raiz do workspace. Antivírus é uma capacidade indisponível enquanto não existir integração real.

## Evidências e verificações

As suítes automatizadas verificam privacidade das query strings, preservação de status, falhas de renderização, duração da sessão, cache/timeout/recuperação da prontidão e instrumentação de consultas com doubles. A integração em MariaDB deve usar alvo descartável conforme o [guia de bootstrap](docs/bootstrap-banco-novo.md); nenhuma evidência de CI deve ser interpretada como execução automática de banco real.

Depois de alterações, executar tipos, arquitetura, lint, formatação, cobertura e build. Testes de alertas usam `promtool` e dados sintéticos. Validar manualmente o ambiente antes de declará-lo operacional.
