import AppError from "../../../../core/appError.js";
import type {
  BenefitUnitOfWork,
  BenefitActor,
  BenefitDelivery,
} from "../../domain/beneficios.contracts.js";
import { BeneficiosPolicy } from "../../domain/beneficios.policy.js";
import { BeneficiosMapper } from "../mapper/beneficios.mapper.js";
import {
  executeBenefitOperation,
  requiredProgram,
  requiredParticipation,
} from "../utils/beneficios-errors.js";
import { createHash } from "node:crypto";

export class EntregarBeneficiosUseCase {
  constructor(
    private readonly unit: BenefitUnitOfWork,
    private readonly policy: BeneficiosPolicy,
    private readonly mapper: BeneficiosMapper,
    private readonly clock: () => Date = () => new Date(),
  ) {}
  execute(
    id: string,
    participationId: string,
    input: { operacao_id: string; beneficio_ids: string[]; versao?: string },
    actor: BenefitActor,
  ) {
    return executeBenefitOperation(() =>
      this.unit.run(async (ports) => {
        const edital = requiredProgram(await ports.lockEdital(id));
        const ids = [...input.beneficio_ids].sort((a, b) => a.localeCompare(b));
        const signature = JSON.stringify([
          "entregar",
          id,
          participationId,
          ids,
          input.versao,
          String(actor.id),
        ]);
        const previous = await ports.operation(input.operacao_id);
        if (previous) {
          if (previous.assinatura !== signature)
            throw new AppError(
              "Operação já utilizada com outros dados.",
              409,
              "BENEFIT_OPERATION_CONFLICT",
            );
          return this.mapper.operationResult(previous.resultado);
        }
        const { participacao: p } = requiredParticipation(
          await ports.lockParticipation(id, participationId),
        );
        const now = this.clock(),
          month = this.policy.currentMonth(now);
        this.policy.assertEligible(edital, p, month, now);
        const catalog = await ports.benefits(id);
        const version = createHash("sha256").update(JSON.stringify(catalog.map((b) => [b.id, b.valor_centavos ?? null, Boolean(b.estoque_ilimitado), Number(b.saldo || 0)]))).digest("hex");
        if (input.versao && input.versao !== version) throw new AppError("O preço ou o estoque dos benefícios mudou. Confira novamente.", 409, "BENEFIT_VERSION_CONFLICT");
        const selected = this.policy.selectBenefits(
          catalog,
          ids,
          await ports.currentDeliveries(id, p.pessoa_id, month),
        );
        const items = [];
        for (const item of selected) {
          const current = item.estoque_ilimitado === false ? await ports.lockBenefit(id, item.id) : item;
          if (!current) throw new AppError("Benefício não encontrado neste edital.", 404, "BENEFIT_NOT_FOUND");
          const controlled = current.estoque_ilimitado === false;
          if (controlled && Number(current.saldo || 0) < 1) throw new AppError("Estoque insuficiente para " + current.nome + ".", 409, "BENEFIT_STOCK_INSUFFICIENT");
          if (controlled) {
            const saldo = Number(current.saldo || 0) - 1;
            await ports.updateBenefit(current.id, { saldo });
          }
          items.push({ ...current, quantidade: 1, estoque_controlado: controlled });
        }
        const delivery: BenefitDelivery = {
          id: ports.newId(),
          edital_id: id,
          participacao_id: p.id,
          pessoa_id: p.pessoa_id,
          mes: month,
          entregue_em: now.toISOString(),
          autor_id: String(actor.id),
          responsavel: await ports.actorName(actor.id),
          estornado_em: null,
          estornado_por: null,
          responsavel_estorno: null,
          motivo_estorno: null,
          itens: items,
        };
        await ports.create(delivery);
        for (const item of items.filter((row) => row.estoque_controlado)) {
          await ports.createMovement({ beneficio_id: item.id, entrega_id: delivery.id, tipo: "entrega", delta: null, saldo_apos: Number(item.saldo || 0) - 1, autor_id: String(actor.id), data: now.toISOString(), motivo: null });
        }
        await ports.audit({
          actor: { userId: actor.id },
          action: "CREATE",
          module: "ft-beneficios",
          resourceType: "entrega_beneficios",
          resourceId: delivery.id,
          result: "SUCCESS",
          requestId: actor.requestId,
          metadata: {
            mes: month,
            beneficios: ids,
            operacao_id: input.operacao_id,
          },
        });
        await ports.remember(
          input.operacao_id,
          id,
          signature,
          await this.mapper.operationSnapshot(delivery),
        );
        return delivery;
      }),
    );
  }
}
