import { DataTypes as D, type QueryInterface, QueryTypes } from "sequelize";

const movementTypes = [
  "saldo_inicial",
  "entrada",
  "ajuste",
  "modalidade",
  "entrega",
  "estorno",
  "devolucao_compra",
];
const previousTypes = movementTypes.slice(0, -1);

export default {
  async up(q: QueryInterface) {
    await q.addColumn("ft_beneficio_movimentos", "movimento_origem_id", {
      type: "CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin",
      allowNull: true,
      references: { model: "ft_beneficio_movimentos", key: "id" },
      onDelete: "RESTRICT",
      onUpdate: "RESTRICT",
    });
    await q.addColumn("ft_beneficio_movimentos", "valor_centavos", {
      type: D.INTEGER.UNSIGNED,
      allowNull: true,
    });
    await q.changeColumn("ft_beneficio_movimentos", "tipo", {
      type: D.ENUM(...movementTypes),
      allowNull: false,
    });
    await q.addIndex("ft_beneficio_movimentos", ["movimento_origem_id"], {
      name: "idx_ft_beneficio_movimentos_origem",
    });
  },
  async down(q: QueryInterface) {
    const [row] = await q.sequelize.query<{ total: number }>(
      "SELECT COUNT(*) AS total FROM ft_beneficio_movimentos WHERE tipo='devolucao_compra' OR movimento_origem_id IS NOT NULL OR valor_centavos IS NOT NULL",
      { type: QueryTypes.SELECT },
    );
    if (Number(row.total))
      throw new Error(
        "Rollback refused: preserve benefit purchase and return history.",
      );
    await q.removeIndex(
      "ft_beneficio_movimentos",
      "idx_ft_beneficio_movimentos_origem",
    );
    await q.removeColumn("ft_beneficio_movimentos", "movimento_origem_id");
    await q.removeColumn("ft_beneficio_movimentos", "valor_centavos");
    await q.changeColumn("ft_beneficio_movimentos", "tipo", {
      type: D.ENUM(...previousTypes),
      allowNull: false,
    });
  },
};
