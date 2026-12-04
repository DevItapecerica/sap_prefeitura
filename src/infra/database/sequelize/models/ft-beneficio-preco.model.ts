import { DataTypes as D, type Sequelize } from "sequelize";
export default (sequelize: Sequelize) => {
  const model = sequelize.define("FtBeneficioPreco", {
    id: { type: D.UUID, defaultValue: D.UUIDV4, primaryKey: true },
    beneficio_id: { type: D.UUID, allowNull: false },
    valor_anterior_centavos: { type: D.INTEGER.UNSIGNED, allowNull: true },
    valor_novo_centavos: { type: D.INTEGER.UNSIGNED, allowNull: true },
    justificativa: { type: D.TEXT, allowNull: false },
    autor_id: { type: D.STRING(64), allowNull: false },
    alterado_em: { type: D.DATE, allowNull: false },
  }, { tableName: "ft_beneficio_precos", timestamps: false });
  (model as any).associate = (models: any) => model.belongsTo(models.FtEditalBeneficio, { foreignKey: "beneficio_id", as: "beneficio", onDelete: "RESTRICT" });
  return model;
};
