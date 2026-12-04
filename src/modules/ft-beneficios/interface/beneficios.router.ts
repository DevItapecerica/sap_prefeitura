import type { FastifyPluginAsync } from "fastify";
import AuthMiddleware from "../../auth/auth.middleware.js";
import { requirePermission } from "../../acess-controll/interface/require-permission.js";
import { configureBodyValidation } from "../../../infra/http/fastify/body-validation.js";
import type {
  BeneficiosController,
  EditalParams,
  ParticipationParams,
  DeliveryParams,
  DeliveryBody,
  ReverseBody,
  BenefitParams,
} from "./beneficios.controller.js";
import type { BenefitQuery } from "../domain/beneficios.contracts.js";
import {
  uuid,
  object,
  preview,
  benefit,
  delivery,
  history,
  report,
  query,
  deliveryBody,
  reverseBody,
  priceBody,
  stockBody,
  purchaseBody,
  purchaseReturnBody,
  adjustmentBody,
  modeBody,
  pagedPrices,
  pagedMovements,
  financialReport,
  stockSummary,
  purchaseResult,
  benefitCatalog,
  response,
  metadata,
  viewConfig,
  createConfig,
  reverseConfig,
  exportConfig,
} from "./beneficios.schema.js";
export const BeneficiosRouter: FastifyPluginAsync<{
  controller?: BeneficiosController;
}> = async (app, options) => {
  const controller =
    options.controller ??
    (
      await import("../factories/makeBeneficiosController.js")
    ).makeBeneficiosController();
  app.addHook("preHandler", AuthMiddleware.verifyJWT);
  configureBodyValidation(app, {
    extraField: (field) => "Campo não permitido: " + field,
    invalidType: "Tipo de campo inválido",
  });
  const allow = requirePermission("ft");
  app.route<{ Params: ParticipationParams; Querystring: BenefitQuery }>({
    method: "GET",
    url: "/:id/participacoes/:participacaoId/beneficios",
    config: viewConfig,
    schema: {
      ...metadata,
      summary: "Consultar benefícios mensais da participação",
      params: object({ id: uuid, participacaoId: uuid }),
      querystring: query,
      response: response(preview),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("consultar_vinculos"),
      allow("consultar_entregas_beneficios"),
    ],
    handler: controller.preview,
  });
  app.route<{ Params: ParticipationParams; Body: DeliveryBody }>({
    method: "POST",
    url: "/:id/participacoes/:participacaoId/beneficios/entregas",
    config: createConfig,
    schema: {
      ...metadata,
      summary: "Entregar benefícios do mês atual",
      params: object({ id: uuid, participacaoId: uuid }),
      body: deliveryBody,
      response: response(delivery),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("consultar_vinculos"),
      allow("consultar_entregas_beneficios"),
      allow("entregar_beneficios"),
    ],
    handler: controller.deliver,
  });
  app.route<{ Params: EditalParams; Querystring: BenefitQuery }>({
    method: "GET",
    url: "/:id/beneficios/entregas",
    config: viewConfig,
    schema: {
      ...metadata,
      summary: "Histórico de entregas de benefícios",
      params: object({ id: uuid }),
      querystring: query,
      response: response(history),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("consultar_vinculos"),
      allow("consultar_entregas_beneficios"),
    ],
    handler: controller.history,
  });
  app.route<{ Params: EditalParams }>({
    method: "GET",
    url: "/:id/beneficios/estoque/resumo",
    config: viewConfig,
    schema: {
      ...metadata,
      summary: "Resumo da posicao atual do estoque de beneficios",
      params: object({ id: uuid }),
      response: response(stockSummary),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("consultar_estoque_beneficios"),
    ],
    handler: controller.stockSummary,
  });
  app.route<{ Params: EditalParams; Querystring: BenefitQuery }>({
    method: "GET",
    url: "/:id/beneficios/estoque",
    config: viewConfig,
    schema: {
      ...metadata,
      summary: "Listar beneficios e posicao de estoque",
      params: object({ id: uuid }),
      querystring: query,
      response: response(benefitCatalog),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("consultar_estoque_beneficios"),
    ],
    handler: controller.catalog,
  });
  app.route<{ Params: BenefitParams; Querystring: BenefitQuery }>({
    method: "GET",
    url: "/:id/beneficios/:beneficioId/compras",
    config: viewConfig,
    schema: {
      ...metadata,
      summary: "Listar compras do beneficio",
      params: object({ id: uuid, beneficioId: uuid }),
      querystring: query,
      response: response(pagedMovements),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("consultar_estoque_beneficios"),
    ],
    handler: controller.purchases,
  });
  app.route<{ Params: BenefitParams; Body: any }>({
    method: "POST",
    url: "/:id/beneficios/:beneficioId/estoque/compras",
    config: createConfig,
    schema: {
      ...metadata,
      summary: "Registrar compra de beneficio",
      params: object({ id: uuid, beneficioId: uuid }),
      body: purchaseBody,
      response: response(purchaseResult),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("registrar_entrada_estoque_beneficios"),
    ],
    handler: controller.purchase,
  });
  app.route<{ Params: BenefitParams & { compraId: string }; Body: any }>({
    method: "POST",
    url: "/:id/beneficios/:beneficioId/estoque/compras/:compraId/devolucoes",
    config: reverseConfig,
    schema: {
      ...metadata,
      summary: "Devolver compra de beneficio",
      params: object({ id: uuid, beneficioId: uuid, compraId: uuid }),
      body: purchaseReturnBody,
      response: response(purchaseResult),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("consultar_estoque_beneficios"),
      allow("estornar_entrada_estoque_beneficios"),
    ],
    handler: controller.returnPurchase,
  });
  app.route<{ Params: BenefitParams; Querystring: BenefitQuery }>({
    method: "GET",
    url: "/:id/beneficios/:beneficioId/precos",
    config: viewConfig,
    schema: {
      ...metadata,
      summary: "Histórico de preços do benefício",
      params: object({ id: uuid, beneficioId: uuid }),
      querystring: query,
      response: response(pagedPrices),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("consultar_estoque_beneficios"),
    ],
    handler: controller.prices,
  });
  app.route<{ Params: BenefitParams; Querystring: BenefitQuery }>({
    method: "GET",
    url: "/:id/beneficios/:beneficioId/movimentacoes",
    config: viewConfig,
    schema: {
      ...metadata,
      summary: "Movimentações do estoque do benefício",
      params: object({ id: uuid, beneficioId: uuid }),
      querystring: query,
      response: response(pagedMovements),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("consultar_estoque_beneficios"),
    ],
    handler: controller.movements,
  });
  app.route<{ Params: BenefitParams; Body: any }>({
    method: "POST",
    url: "/:id/beneficios/:beneficioId/valor",
    config: reverseConfig,
    schema: {
      ...metadata,
      summary: "Alterar valor do benefício",
      params: object({ id: uuid, beneficioId: uuid }),
      body: priceBody,
      response: response(benefit),
    },
    preHandler: [allow("consultar_edital"), allow("alterar_valor_beneficios")],
    handler: controller.price,
  });
  app.route<{ Params: BenefitParams; Body: any }>({
    method: "POST",
    url: "/:id/beneficios/:beneficioId/estoque/entradas",
    config: createConfig,
    schema: {
      ...metadata,
      summary: "Registrar entrada de benefício",
      params: object({ id: uuid, beneficioId: uuid }),
      body: stockBody,
      response: response(benefit),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("registrar_entrada_estoque_beneficios"),
    ],
    handler: controller.entry,
  });
  app.route<{ Params: BenefitParams; Body: any }>({
    method: "POST",
    url: "/:id/beneficios/:beneficioId/estoque/ajustes",
    config: reverseConfig,
    schema: {
      ...metadata,
      summary: "Ajustar estoque de benefício",
      params: object({ id: uuid, beneficioId: uuid }),
      body: adjustmentBody,
      response: response(benefit),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("ajustar_estoque_beneficios"),
    ],
    handler: controller.adjustment,
  });
  app.route<{ Params: BenefitParams; Body: any }>({
    method: "POST",
    url: "/:id/beneficios/:beneficioId/estoque/modalidade",
    config: reverseConfig,
    schema: {
      ...metadata,
      summary: "Alterar modalidade do estoque do benefício",
      params: object({ id: uuid, beneficioId: uuid }),
      body: modeBody,
      response: response(benefit),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("ajustar_estoque_beneficios"),
    ],
    handler: controller.mode,
  });
  app.route<{ Params: DeliveryParams; Body: ReverseBody }>({
    method: "POST",
    url: "/:id/beneficios/entregas/:entregaId/estornar",
    config: reverseConfig,
    schema: {
      ...metadata,
      summary: "Estornar integralmente entrega de benefícios",
      params: object({ id: uuid, entregaId: uuid }),
      body: reverseBody,
      response: response(delivery),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("consultar_entregas_beneficios"),
      allow("estornar_entrega_beneficios"),
      allow("consultar_vinculos"),
    ],
    handler: controller.reverse,
  });
  app.route<{ Params: EditalParams; Querystring: BenefitQuery }>({
    method: "GET",
    url: "/:id/beneficios/relatorio",
    config: viewConfig,
    schema: {
      ...metadata,
      summary: "Relatório mensal de retiradas e pendências",
      params: object({ id: uuid }),
      querystring: query,
      response: response(report),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("gerar_relatorio_beneficios"),
    ],
    handler: controller.report,
  });
  app.route<{ Params: EditalParams; Querystring: BenefitQuery }>({
    method: "GET",
    url: "/:id/beneficios/relatorio.csv",
    config: exportConfig,
    schema: {
      ...metadata,
      summary: "Exportar relatório mensal de benefícios em CSV",
      params: object({ id: uuid }),
      querystring: query,
      response: response({ type: "string" }),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("gerar_relatorio_beneficios"),
    ],
    handler: controller.csv,
  });
  app.route<{ Params: EditalParams; Querystring: BenefitQuery }>({
    method: "GET",
    url: "/:id/beneficios/relatorio-financeiro",
    config: viewConfig,
    schema: {
      ...metadata,
      summary: "Relatório financeiro mensal de benefícios",
      params: object({ id: uuid }),
      querystring: query,
      response: response(financialReport),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("gerar_relatorio_financeiro_beneficios"),
    ],
    handler: controller.financial,
  });
  app.route<{ Params: EditalParams; Querystring: BenefitQuery }>({
    method: "GET",
    url: "/:id/beneficios/relatorio-financeiro.csv",
    config: exportConfig,
    schema: {
      ...metadata,
      summary: "Exportar relatório financeiro de benefícios",
      params: object({ id: uuid }),
      querystring: query,
      response: response({ type: "string" }),
    },
    preHandler: [
      allow("consultar_edital"),
      allow("gerar_relatorio_financeiro_beneficios"),
    ],
    handler: controller.financialCsv,
  });
};
