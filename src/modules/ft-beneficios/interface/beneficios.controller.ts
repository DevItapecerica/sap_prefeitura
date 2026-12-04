import type { FastifyRequest, FastifyReply } from "fastify";
import type { ConsultarBeneficiosParticipacaoUseCase } from "../application/use-case/consultar-beneficios-participacao.use-case.js";
import type { EntregarBeneficiosUseCase } from "../application/use-case/entregar-beneficios.use-case.js";
import type { ConsultarHistoricoBeneficiosUseCase } from "../application/use-case/consultar-historico-beneficios.use-case.js";
import type { EstornarBeneficiosUseCase } from "../application/use-case/estornar-beneficios.use-case.js";
import type { ConsultarRelatorioBeneficiosUseCase } from "../application/use-case/consultar-relatorio-beneficios.use-case.js";
import type { ExportarRelatorioBeneficiosUseCase } from "../application/use-case/exportar-relatorio-beneficios.use-case.js";
import type { GerenciarBeneficiosUseCase } from "../application/use-case/gerenciar-beneficios.use-case.js";
import type { RelatorioFinanceiroBeneficiosUseCase } from "../application/use-case/relatorio-financeiro-beneficios.use-case.js";
import type { BenefitQuery } from "../domain/beneficios.contracts.js";
export type EditalParams = { id: string };
export type ParticipationParams = EditalParams & { participacaoId: string };
export type DeliveryParams = EditalParams & { entregaId: string };
export type BenefitParams = EditalParams & { beneficioId: string };
export type DeliveryBody = {
  operacao_id: string;
  beneficio_ids: string[];
  versao?: string;
};
export type ReverseBody = { operacao_id: string; motivo: string };
export interface BeneficiosUseCases {
  preview: Pick<ConsultarBeneficiosParticipacaoUseCase, "execute">;
  deliver: Pick<EntregarBeneficiosUseCase, "execute">;
  history: Pick<ConsultarHistoricoBeneficiosUseCase, "execute">;
  reverse: Pick<EstornarBeneficiosUseCase, "execute">;
  report: Pick<ConsultarRelatorioBeneficiosUseCase, "execute">;
  csv: Pick<ExportarRelatorioBeneficiosUseCase, "execute">;
  control?: GerenciarBeneficiosUseCase;
  financial?: RelatorioFinanceiroBeneficiosUseCase;
}
export class BeneficiosController {
  constructor(private readonly useCases: BeneficiosUseCases) {}
  preview = (
    r: FastifyRequest<{
      Params: ParticipationParams;
      Querystring: BenefitQuery;
    }>,
  ) =>
    this.useCases.preview.execute(
      r.params.id,
      r.params.participacaoId,
      r.query,
    );
  deliver = (
    r: FastifyRequest<{ Params: ParticipationParams; Body: DeliveryBody }>,
  ) =>
    this.useCases.deliver.execute(
      r.params.id,
      r.params.participacaoId,
      r.body,
      {
        id: r.user.id,
        requestId: r.id,
      },
    );
  history = (
    r: FastifyRequest<{ Params: EditalParams; Querystring: BenefitQuery }>,
  ) => this.useCases.history.execute(r.params.id, r.query);
  reverse = (
    r: FastifyRequest<{ Params: DeliveryParams; Body: ReverseBody }>,
  ) =>
    this.useCases.reverse.execute(r.params.id, r.params.entregaId, r.body, {
      id: r.user.id,
      requestId: r.id,
    });
  report = (
    r: FastifyRequest<{ Params: EditalParams; Querystring: BenefitQuery }>,
  ) => this.useCases.report.execute(r.params.id, r.query);
  csv = async (
    r: FastifyRequest<{ Params: EditalParams; Querystring: BenefitQuery }>,
    reply: FastifyReply,
  ) => {
    const csv = await this.useCases.csv.execute(r.params.id, r.query);
    return reply
      .type("text/csv; charset=utf-8")
      .header("Content-Disposition", "attachment; filename=beneficios.csv")
      .send(csv);
  };
  prices = (
    r: FastifyRequest<{ Params: BenefitParams; Querystring: BenefitQuery }>,
  ) =>
    this.useCases.control!.prices(r.params.id, r.params.beneficioId, r.query);
  movements = (
    r: FastifyRequest<{ Params: BenefitParams; Querystring: BenefitQuery }>,
  ) =>
    this.useCases.control!.movements(
      r.params.id,
      r.params.beneficioId,
      r.query,
    );
  stockSummary = (r: FastifyRequest<{ Params: EditalParams }>) =>
    this.useCases.control!.stockSummary(r.params.id);
  catalog = (
    r: FastifyRequest<{ Params: EditalParams; Querystring: BenefitQuery }>,
  ) => this.useCases.control!.catalog(r.params.id, r.query);
  purchases = (
    r: FastifyRequest<{ Params: BenefitParams; Querystring: BenefitQuery }>,
  ) =>
    this.useCases.control!.purchases(
      r.params.id,
      r.params.beneficioId,
      r.query,
    );
  purchase = (r: FastifyRequest<{ Params: BenefitParams; Body: unknown }>) =>
    this.useCases.control!.purchase(
      r.params.id,
      r.params.beneficioId,
      r.body as any,
      { id: r.user.id, requestId: r.id },
    );
  returnPurchase = (
    r: FastifyRequest<{
      Params: BenefitParams & { compraId: string };
      Body: unknown;
    }>,
  ) =>
    this.useCases.control!.returnPurchase(
      r.params.id,
      r.params.beneficioId,
      r.params.compraId,
      r.body as any,
      { id: r.user.id, requestId: r.id },
    );
  price = (r: FastifyRequest<{ Params: BenefitParams; Body: unknown }>) =>
    this.useCases.control!.price(
      r.params.id,
      r.params.beneficioId,
      r.body as any,
      { id: r.user.id, requestId: r.id },
    );
  entry = (r: FastifyRequest<{ Params: BenefitParams; Body: unknown }>) =>
    this.useCases.control!.entry(
      r.params.id,
      r.params.beneficioId,
      r.body as any,
      { id: r.user.id, requestId: r.id },
    );
  adjustment = (r: FastifyRequest<{ Params: BenefitParams; Body: unknown }>) =>
    this.useCases.control!.adjustment(
      r.params.id,
      r.params.beneficioId,
      r.body as any,
      { id: r.user.id, requestId: r.id },
    );
  mode = (r: FastifyRequest<{ Params: BenefitParams; Body: unknown }>) =>
    this.useCases.control!.mode(
      r.params.id,
      r.params.beneficioId,
      r.body as any,
      { id: r.user.id, requestId: r.id },
    );
  financial = (
    r: FastifyRequest<{ Params: EditalParams; Querystring: BenefitQuery }>,
  ) => this.useCases.financial!.execute(r.params.id, r.query);
  financialCsv = async (
    r: FastifyRequest<{ Params: EditalParams; Querystring: BenefitQuery }>,
    reply: FastifyReply,
  ) =>
    reply
      .type("text/csv; charset=utf-8")
      .header(
        "Content-Disposition",
        "attachment; filename=beneficios-financeiro.csv",
      )
      .send(await this.useCases.financial!.csv(r.params.id, r.query));
}
