import { DataTypes as D, Sequelize } from "sequelize";
export default (sequelize: Sequelize) => {
  const model = sequelize.define(
    "FtEditalBeneficio",
    {
      id: { type: D.UUID, defaultValue: D.UUIDV4, primaryKey: true },
      edital_id: { type: D.UUID, allowNull: false },
      nome: { type: D.STRING(120), allowNull: false },
      descricao: D.TEXT,
      valor_centavos: { type: D.INTEGER.UNSIGNED, allowNull: true },
      estoque_ilimitado: { type: D.BOOLEAN, allowNull: false, defaultValue: true },
      saldo: { type: D.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    },
    { tableName: "ft_edital_beneficios", timestamps: true, paranoid: true },
  );
  (model as any).associate = (models: any) => {
    model.hasMany(models.FtBeneficioPreco, { foreignKey: "beneficio_id", as: "precos" });
    model.hasMany(models.FtBeneficioMovimento, { foreignKey: "beneficio_id", as: "movimentacoes" });
  };
  return model;
};
