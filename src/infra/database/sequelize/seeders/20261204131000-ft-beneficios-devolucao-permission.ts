import { QueryTypes, type QueryInterface } from "sequelize";

export default {
  async up(q: QueryInterface) {
    const now = new Date();
    await q.sequelize.transaction(async (transaction) => {
      const [rows] = await q.sequelize.query(
        "SELECT id FROM permission_actions WHERE service_id=6 AND module_key='ft' AND action='estornar_entrada_estoque_beneficios' LIMIT 1",
        { transaction },
      );
      if (!(rows as unknown[]).length)
        await q.bulkInsert(
          "permission_actions",
          [
            {
              service_id: 6,
              module_key: "ft",
              action: "estornar_entrada_estoque_beneficios",
              createdAt: now,
              updatedAt: now,
            },
          ],
          { transaction },
        );
    });
  },
  async down(q: QueryInterface) {
    await q.sequelize.transaction(async (transaction) => {
      const [row] = await q.sequelize.query<{ total: number }>(
        "SELECT COUNT(*) total FROM role_permissions rp JOIN permission_actions p ON p.id=rp.permission_action_id WHERE p.service_id=6 AND p.module_key='ft' AND p.action='estornar_entrada_estoque_beneficios'",
        { type: QueryTypes.SELECT, transaction },
      );
      if (Number(row.total))
        throw new Error(
          "Rollback refused: benefit purchase return permission has grants",
        );
      await q.bulkDelete(
        "permission_actions",
        {
          service_id: 6,
          module_key: "ft",
          action: "estornar_entrada_estoque_beneficios",
        },
        { transaction },
      );
    });
  },
};
