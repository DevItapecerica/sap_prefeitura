import errors from "../../../core/schema/errorSchema.js";
export const uuid = { type: "string", format: "uuid" };
const text = { type: "string" };
const nullableText = { type: ["string", "null"] };
export const object = (
  properties: Record<string, unknown>,
  required = Object.keys(properties),
) => ({ type: "object", additionalProperties: false, properties, required });
const money = {
  anyOf: [
    { type: "number", minimum: 0, maximum: 9999999.99 },
    { type: "null" },
  ],
};
const integer = { type: "integer", minimum: 0 };
export const benefit = object(
  {
    id: uuid,
    nome: text,
    descricao: nullableText,
    valor_unitario: money,
    estoque_ilimitado: { type: "boolean" },
    saldo: { type: "integer", minimum: 0 },
    quantidade: { type: "integer", minimum: 1 },
    estoque_controlado: { type: "boolean" },
  },
  ["id", "nome", "descricao"],
);
export const delivery = object({
  id: uuid,
  edital_id: uuid,
  participacao_id: uuid,
  pessoa_id: uuid,
  mes: text,
  entregue_em: text,
  autor_id: text,
  responsavel: text,
  estornado_em: nullableText,
  estornado_por: nullableText,
  responsavel_estorno: nullableText,
  motivo_estorno: nullableText,
  itens: { type: "array", items: benefit },
});
const person = object({ id: uuid, nome: text, cpf: text });
export const preview = object({
  mes: text,
  pessoa: person,
  participacao_id: uuid,
  permitir_encerrados: { type: "boolean" },
  impedimento: nullableText,
  versao: text,
  beneficios: {
    type: "array",
    items: object(
      {
        id: uuid,
        nome: text,
        descricao: nullableText,
        valor_unitario: money,
        estoque_ilimitado: { type: "boolean" },
        saldo: integer,
        saldo_disponivel: { anyOf: [integer, { type: "null" }] },
        retirada: { anyOf: [delivery, { type: "null" }] },
      },
      [
        "id",
        "nome",
        "descricao",
        "valor_unitario",
        "estoque_ilimitado",
        "saldo",
        "saldo_disponivel",
        "retirada",
      ],
    ),
  },
});
export const history = object({
  rows: {
    type: "array",
    items: object({ ...delivery.properties, nome: text }),
  },
  count: integer,
});
export const report = object({
  rows: {
    type: "array",
    items: object({
      pessoa_id: uuid,
      nome: text,
      cpf: text,
      beneficio_id: uuid,
      beneficio: text,
      mes: text,
      situacao: { type: "string", enum: ["retirado", "pendente"] },
      entregue_em: nullableText,
      responsavel: nullableText,
    }),
  },
  count: integer,
  mes: text,
  totais: object({
    previstos: integer,
    retirados: integer,
    pendentes: integer,
  }),
  beneficios: { type: "array", items: benefit },
  por_beneficio: {
    type: "array",
    items: object({
      beneficio_id: uuid,
      beneficio: text,
      previstos: integer,
      retirados: integer,
      pendentes: integer,
    }),
  },
});
export const month = { type: "string", pattern: "^\\d{4}-(0[1-9]|1[0-2])$" };
export const query = object(
  {
    mes: month,
    page: integer,
    limit: { type: "integer", minimum: 1, maximum: 50 },
    search: { type: "string", maxLength: 255 },
    beneficio_id: uuid,
    participacao_id: uuid,
    situacao: { type: "string", enum: ["todos", "retirados", "pendentes"] },
  },
  [],
);
export const deliveryBody = object({
  operacao_id: uuid,
  versao: { type: "string", pattern: "^[a-f0-9]{64}$" },
  beneficio_ids: {
    type: "array",
    minItems: 1,
    maxItems: 100,
    uniqueItems: true,
    items: uuid,
  },
});
export const commandBase = {
  operacao_id: uuid,
  justificativa: {
    type: "string",
    minLength: 3,
    maxLength: 1000,
    pattern: "\\S",
  },
};
export const priceBody = object({ ...commandBase, valor_unitario: money });
export const stockBody = object(
  {
    operacao_id: uuid,
    quantidade: { type: "integer", minimum: 1, maximum: 1000000 },
    justificativa: { type: "string", maxLength: 1000 },
  },
  ["operacao_id", "quantidade"],
);
export const purchaseBody = object(
  {
    operacao_id: uuid,
    quantidade: { type: "integer", minimum: 1, maximum: 1000000 },
    valor_unitario: money,
    justificativa: { type: "string", maxLength: 1000 },
  },
  ["operacao_id", "quantidade"],
);
export const purchaseReturnBody = object({
  operacao_id: uuid,
  quantidade: { type: "integer", minimum: 1, maximum: 1000000 },
  justificativa: {
    type: "string",
    minLength: 3,
    maxLength: 1000,
    pattern: "\\S",
  },
});
export const adjustmentBody = object({
  ...commandBase,
  quantidade: {
    type: "integer",
    minimum: -1000000,
    maximum: 1000000,
    not: { const: 0 },
  },
});
export const modeBody = object(
  {
    ...commandBase,
    estoque_ilimitado: { type: "boolean" },
    saldo: { type: "integer", minimum: 0, maximum: 1000000000 },
  },
  ["operacao_id", "justificativa", "estoque_ilimitado"],
);
export const pagedPrices = object({
  rows: {
    type: "array",
    items: { type: "object", additionalProperties: true },
  },
  count: integer,
});
export const pagedMovements = pagedPrices;
export const purchaseResult = { type: "object", additionalProperties: true };
export const benefitCatalog = object({
  rows: { type: "array", items: benefit },
  count: integer,
  catalogo_bloqueado: { type: "boolean" },
  edital_encerrado: { type: "boolean" },
});
export const financialReport = { type: "object", additionalProperties: true };
export const stockSummary = object({
  beneficios: integer,
  estoque_finito: integer,
  estoque_ilimitado: integer,
  saldo_finito: integer,
  sem_estoque: integer,
  sem_valor: integer,
});
export const reverseBody = object({
  operacao_id: uuid,
  motivo: { type: "string", minLength: 3, maxLength: 1000, pattern: "\\S" },
});
export const response = (resource: object) => ({
  200: resource,
  ...errors,
  409: errors[400],
  422: errors[400],
});
const audit = {
  module: "ft-beneficios",
  resourceType: "entrega_beneficios",
  resourceIdParam: "id",
  omitRequestedChanges: true,
};
export const viewConfig = {
  audit: { ...audit, failureAction: "VIEW" as const },
};
export const createConfig = {
  audit: { ...audit, failureAction: "CREATE" as const },
};
export const reverseConfig = {
  audit: { ...audit, failureAction: "UPDATE" as const },
};
export const exportConfig = {
  audit: { ...audit, failureAction: "EXPORT" as const },
};
export const metadata = {
  tags: ["PEAAD - Benefícios"],
  security: [{ JWTToken: [] }],
};
