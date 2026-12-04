import AppError from "../../../../core/appError.js";
import type { BenefitActor, BenefitUnitOfWork, BenefitQuery } from "../../domain/beneficios.contracts.js";
import { BeneficiosMapper } from "../mapper/beneficios.mapper.js";
import { executeBenefitOperation, requiredProgram } from "../utils/beneficios-errors.js";

type Command = { operacao_id: string; justificativa?: string };
export class GerenciarBeneficiosUseCase {
  constructor(private unit: BenefitUnitOfWork, private mapper: BeneficiosMapper, private clock = () => new Date()) {}
  private reason(value: unknown) { const text = String(value || "").trim(); if (text.length < 3 || text.length > 1000) throw new AppError("Informe justificativa de 3 a 1000 caracteres.", 422, "BENEFIT_REASON_INVALID"); return text; }
  private cents(value: number | null) { if (value === null) return null; const cents = Math.round(Number(value) * 100); if (!Number.isFinite(value) || value < 0 || cents > 999999999 || Math.abs(value * 100 - cents) > 0.000001) throw new AppError("Informe um valor válido, com até duas casas decimais.", 422, "BENEFIT_VALUE_INVALID"); return cents; }
  private quantity(value: number, signed = false) { if (!Number.isInteger(value) || value === 0 || Math.abs(value) > 1000000 || (!signed && value < 0)) throw new AppError("Informe uma quantidade inteira válida.", 422, "BENEFIT_QUANTITY_INVALID"); return value; }
  private async run<T>(operation: string, editalId: string, benefitId: string, input: Command, actor: BenefitActor, work: (ports: any, row: any) => Promise<T>) {
    return executeBenefitOperation(() => this.unit.run(async (ports) => {
      requiredProgram(await ports.lockEdital(editalId));
      const signature = JSON.stringify([operation, editalId, benefitId, input, String(actor.id)]);
      const previous = await ports.operation(input.operacao_id);
      if (previous) { if (previous.assinatura !== signature) throw new AppError("Operação já utilizada com outros dados.", 409, "BENEFIT_OPERATION_CONFLICT"); return this.mapper.operationValue<T>(previous.resultado); }
      const row = await ports.lockBenefit(editalId, benefitId);
      if (!row) throw new AppError("Benefício não encontrado neste edital.", 404, "BENEFIT_NOT_FOUND");
      const result = await work(ports, row);
      await ports.audit({ actor: { userId: actor.id }, action: "UPDATE", module: "ft-beneficios", resourceType: "estoque_beneficio", resourceId: benefitId, result: "SUCCESS", requestId: actor.requestId, metadata: { operation, operacao_id: input.operacao_id } });
      await ports.remember(input.operacao_id, editalId, signature, await this.mapper.valueSnapshot(result));
      return result;
    }));
  }
  price(editalId: string, benefitId: string, input: Command & { valor_unitario: number | null }, actor: BenefitActor) {
    return this.run("alterar_valor", editalId, benefitId, input, actor, async (t, row) => {
      const next = this.cents(input.valor_unitario), reason = this.reason(input.justificativa);
      if (next === row.valor_centavos) throw new AppError("O novo valor deve ser diferente do atual.", 422, "BENEFIT_VALUE_UNCHANGED");
      const result = await t.updateBenefit(row.id, { valor_centavos: next });
      await t.createPrice({ beneficio_id: row.id, valor_anterior_centavos: row.valor_centavos ?? null, valor_novo_centavos: next, justificativa: reason, autor_id: String(actor.id), alterado_em: this.clock().toISOString() });
      return result;
    });
  }
  entry(editalId: string, benefitId: string, input: Command & { quantidade: number }, actor: BenefitActor) { return this.stock("entrada", editalId, benefitId, input, actor, false); }
  adjustment(editalId: string, benefitId: string, input: Command & { quantidade: number }, actor: BenefitActor) { return this.stock("ajuste", editalId, benefitId, input, actor, true); }
  private stock(operation: string, editalId: string, benefitId: string, input: Command & { quantidade: number }, actor: BenefitActor, signed: boolean) {
    return this.run(operation, editalId, benefitId, input, actor, async (t, row) => {
      if (row.estoque_ilimitado) throw new AppError("Altere o benefício para estoque finito antes de movimentar o saldo.", 409, "BENEFIT_STOCK_UNLIMITED");
      const delta = this.quantity(input.quantidade, signed), saldo = Number(row.saldo || 0) + delta;
      if (!Number.isSafeInteger(saldo) || saldo < 0 || saldo > 1000000000) throw new AppError("Saldo insuficiente ou acima do limite.", 409, "BENEFIT_STOCK_INVALID");
      const motivo = signed ? this.reason(input.justificativa) : String(input.justificativa || "").trim() || null;
      const result = await t.updateBenefit(row.id, { saldo });
      await t.createMovement({ beneficio_id: row.id, entrega_id: null, tipo: operation, delta, saldo_apos: saldo, autor_id: String(actor.id), data: this.clock().toISOString(), motivo });
      return result;
    });
  }
  mode(editalId: string, benefitId: string, input: Command & { estoque_ilimitado: boolean; saldo?: number }, actor: BenefitActor) {
    return this.run("modalidade", editalId, benefitId, input, actor, async (t, row) => {
      const reason = this.reason(input.justificativa);
      if (input.estoque_ilimitado === row.estoque_ilimitado) throw new AppError("A modalidade informada já está ativa.", 422, "BENEFIT_MODE_UNCHANGED");
      let saldo = Number(row.saldo || 0);
      if (!input.estoque_ilimitado) { saldo = Number(input.saldo); if (!Number.isInteger(saldo) || saldo < 0 || saldo > 1000000000) throw new AppError("Informe o saldo inicial do estoque finito.", 422, "BENEFIT_STOCK_INVALID"); }
      const result = await t.updateBenefit(row.id, { estoque_ilimitado: input.estoque_ilimitado, saldo });
      await t.createMovement({ beneficio_id: row.id, entrega_id: null, tipo: "modalidade", delta: null, saldo_apos: input.estoque_ilimitado ? null : saldo, autor_id: String(actor.id), data: this.clock().toISOString(), motivo: reason });
      return result;
    });
  }
  prices(editalId: string, benefitId: string, query: BenefitQuery) { return this.unit.read.prices(editalId, benefitId, query); }
  movements(editalId: string, benefitId: string, query: BenefitQuery) { return this.unit.read.movements(editalId, benefitId, query); }
  async stockSummary(editalId: string) {
    requiredProgram(await this.unit.read.edital(editalId));
    const benefits = await this.unit.read.benefits(editalId);
    const finite = benefits.filter((row) => row.estoque_ilimitado === false);
    return {
      beneficios: benefits.length,
      estoque_finito: finite.length,
      estoque_ilimitado: benefits.length - finite.length,
      saldo_finito: finite.reduce((total, row) => total + Number(row.saldo || 0), 0),
      sem_estoque: finite.filter((row) => Number(row.saldo || 0) === 0).length,
      sem_valor: benefits.filter((row) => row.valor_centavos == null).length,
    };
  }
}
