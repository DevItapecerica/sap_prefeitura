import { DataTypes as D, type QueryInterface, QueryTypes } from "sequelize";
const uuid = () => ({ type: "CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin", allowNull: false });
const ref = (table: string) => ({ ...uuid(), references: { model: table, key: "id" }, onDelete: "RESTRICT", onUpdate: "RESTRICT" });
export default {
  async up(q: QueryInterface) {
    await q.addColumn("ft_edital_beneficios", "valor_centavos", { type: D.INTEGER.UNSIGNED, allowNull: true });
    await q.addColumn("ft_edital_beneficios", "estoque_ilimitado", { type: D.BOOLEAN, allowNull: false, defaultValue: true });
    await q.addColumn("ft_edital_beneficios", "saldo", { type: D.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 });
    await q.addColumn("ft_beneficio_entrega_itens", "quantidade", { type: D.INTEGER.UNSIGNED, allowNull: false, defaultValue: 1 });
    await q.addColumn("ft_beneficio_entrega_itens", "valor_centavos", { type: D.INTEGER.UNSIGNED, allowNull: true });
    await q.addColumn("ft_beneficio_entrega_itens", "estoque_controlado", { type: D.BOOLEAN, allowNull: false, defaultValue: false });
    await q.createTable("ft_beneficio_precos", {
      id: { ...uuid(), primaryKey: true }, beneficio_id: ref("ft_edital_beneficios"),
      valor_anterior_centavos: { type: D.INTEGER.UNSIGNED, allowNull: true }, valor_novo_centavos: { type: D.INTEGER.UNSIGNED, allowNull: true },
      justificativa: { type: D.TEXT, allowNull: false }, autor_id: { type: D.STRING(64), allowNull: false }, alterado_em: { type: D.DATE, allowNull: false },
    });
    await q.createTable("ft_beneficio_movimentos", {
      id: { ...uuid(), primaryKey: true }, beneficio_id: ref("ft_edital_beneficios"), entrega_id: { ...ref("ft_beneficio_entregas"), allowNull: true },
      tipo: { type: D.ENUM("saldo_inicial", "entrada", "ajuste", "modalidade", "entrega", "estorno"), allowNull: false },
      delta: { type: D.INTEGER, allowNull: true }, saldo_apos: { type: D.INTEGER.UNSIGNED, allowNull: true }, autor_id: { type: D.STRING(64), allowNull: false }, data: { type: D.DATE, allowNull: false }, motivo: { type: D.TEXT, allowNull: true },
    });
    await q.addIndex("ft_beneficio_precos", ["beneficio_id", "alterado_em"]);
    await q.addIndex("ft_beneficio_movimentos", ["beneficio_id", "data"]);
  },
  async down(q: QueryInterface) {
    const [row] = await q.sequelize.query<{ total: number }>("SELECT (SELECT COUNT(*) FROM ft_beneficio_precos) + (SELECT COUNT(*) FROM ft_beneficio_movimentos) AS total", { type: QueryTypes.SELECT });
    if (Number(row.total)) throw new Error("Rollback refused: preserve benefit price and stock history.");
    await q.dropTable("ft_beneficio_movimentos"); await q.dropTable("ft_beneficio_precos");
    for (const column of ["estoque_controlado", "valor_centavos", "quantidade"]) await q.removeColumn("ft_beneficio_entrega_itens", column);
    for (const column of ["saldo", "estoque_ilimitado", "valor_centavos"]) await q.removeColumn("ft_edital_beneficios", column);
  },
};
