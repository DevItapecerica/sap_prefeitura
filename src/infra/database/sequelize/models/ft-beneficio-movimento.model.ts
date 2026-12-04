import { DataTypes as D, type Sequelize } from "sequelize";
export default (sequelize: Sequelize) => {
  const model = sequelize.define(
    "FtBeneficioMovimento",
    {
      id: { type: D.UUID, defaultValue: D.UUIDV4, primaryKey: true },
      beneficio_id: { type: D.UUID, allowNull: false },
      entrega_id: { type: D.UUID, allowNull: true },
      movimento_origem_id: { type: D.UUID, allowNull: true },
      tipo: {
        type: D.ENUM(
          "saldo_inicial",
          "entrada",
          "ajuste",
          "modalidade",
          "entrega",
          "estorno",
          "devolucao_compra",
        ),
        allowNull: false,
      },
      delta: { type: D.INTEGER, allowNull: true },
      saldo_apos: { type: D.INTEGER.UNSIGNED, allowNull: true },
      valor_centavos: { type: D.INTEGER.UNSIGNED, allowNull: true },
      autor_id: { type: D.STRING(64), allowNull: false },
      data: { type: D.DATE, allowNull: false },
      motivo: { type: D.TEXT, allowNull: true },
    },
    { tableName: "ft_beneficio_movimentos", timestamps: false },
  );
  (model as any).associate = (models: any) => {
    model.belongsTo(models.FtEditalBeneficio, {
      foreignKey: "beneficio_id",
      as: "beneficio",
      onDelete: "RESTRICT",
    });
    model.belongsTo(models.FtBeneficioEntrega, {
      foreignKey: "entrega_id",
      as: "entrega",
      onDelete: "RESTRICT",
    });
    model.belongsTo(model, {
      foreignKey: "movimento_origem_id",
      as: "movimento_origem",
      onDelete: "RESTRICT",
    });
  };
  return model;
};
