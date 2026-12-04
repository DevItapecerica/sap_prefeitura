import { QueryInterface, QueryTypes } from "sequelize";
import { FT_BENEFICIOS_ACTIONS } from "../../../../modules/acess-controll/domain/permission-catalog.js";
export default {
  async up(q: QueryInterface) {
    await q.sequelize.transaction(async (transaction) => {
      const existing = await q.sequelize.query<{ action: string }>("SELECT action FROM permission_actions WHERE service_id=6 AND module_key='ft'", { type: QueryTypes.SELECT, transaction });
      const now = new Date();
      for (const action of FT_BENEFICIOS_ACTIONS) if (!existing.some((row) => row.action === action)) await q.bulkInsert("permission_actions", [{ service_id: 6, module_key: "ft", action, createdAt: now, updatedAt: now }], { transaction });
    });
  },
  async down(q: QueryInterface) {
    const actions = ["consultar_estoque_beneficios", "alterar_valor_beneficios", "registrar_entrada_estoque_beneficios", "ajustar_estoque_beneficios", "gerar_relatorio_financeiro_beneficios"];
    await q.sequelize.transaction(async (transaction) => {
      const [row] = await q.sequelize.query<{ total: number }>("SELECT COUNT(*) total FROM role_permissions rp JOIN permission_actions p ON p.id=rp.permission_action_id WHERE p.module_key='ft' AND p.action IN (:actions)", { type: QueryTypes.SELECT, transaction, replacements: { actions } });
      if (Number(row.total)) throw new Error("Rollback refused: benefit stock permissions have grants");
      await q.bulkDelete("permission_actions", { module_key: "ft", action: actions }, { transaction });
    });
  },
};
