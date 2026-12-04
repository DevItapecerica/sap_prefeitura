import type { BenefitQuery, BenefitReader } from "../../domain/beneficios.contracts.js";
import { BeneficiosPolicy } from "../../domain/beneficios.policy.js";
import { BeneficiosMapper } from "../mapper/beneficios.mapper.js";
import { executeBenefitOperation, requiredProgram } from "../utils/beneficios-errors.js";
import { businessDate } from "../../../ft-edital/domain/services/edital-workflow.policy.js";
export class RelatorioFinanceiroBeneficiosUseCase {
  constructor(private repository: BenefitReader, private policy: BeneficiosPolicy, private mapper: BeneficiosMapper, private clock = () => new Date()) {}
  complete(id: string, query: BenefitQuery = {}) { return executeBenefitOperation(async () => {
    const edital = requiredProgram(await this.repository.edital(id)), now = this.clock(), mes = this.policy.month(query.mes || this.policy.currentMonth(now), now);
    const source = await this.repository.reportSource(edital, mes, businessDate(now));
    const people = new Map((await Promise.all(source.pessoas.map((p) => this.mapper.person(p)))).map((p) => [p.id, p]));
    const search = query.search?.trim().toLocaleLowerCase("pt-BR") || "";
    const rows = source.entregas.filter((d) => !d.estornado_em).flatMap((d) => d.itens.map((item) => {
      const person = people.get(d.pessoa_id)!; const valor = item.valor_centavos == null ? null : Number(item.valor_centavos) / 100;
      return { entrega_id: d.id, pessoa_id: d.pessoa_id, nome: person?.nome || "—", cpf: person?.cpf || "", beneficio_id: item.id, beneficio: item.nome, mes, quantidade: item.quantidade || 1, valor_unitario: valor, gasto: valor == null ? null : valor * (item.quantidade || 1), entregue_em: d.entregue_em, responsavel: d.responsavel };
    })).filter((r) => (!query.beneficio_id || r.beneficio_id === query.beneficio_id) && (!search || r.nome.toLocaleLowerCase("pt-BR").includes(search) || r.cpf.replace(/\D/g, "") === search.replace(/\D/g, "")));
    const groups = new Map<string, any>(); for (const row of rows) { const g = groups.get(row.beneficio_id) || { beneficio_id: row.beneficio_id, beneficio: row.beneficio, quantidade: 0, gasto_conhecido: 0, itens_sem_valor: 0 }; g.quantidade += row.quantidade; if (row.gasto == null) g.itens_sem_valor += row.quantidade; else g.gasto_conhecido += row.gasto; groups.set(row.beneficio_id, g); }
    return { mes, rows, count: rows.length, resumo: { entregas: new Set(rows.map((r) => r.entrega_id)).size, unidades: rows.reduce((s, r) => s + r.quantidade, 0), gasto_conhecido: rows.reduce((s, r) => s + (r.gasto || 0), 0), itens_sem_valor: rows.reduce((s, r) => s + (r.gasto == null ? r.quantidade : 0), 0), custo_completo: rows.every((r) => r.gasto != null) }, por_beneficio: [...groups.values()] };
  }); }
  async execute(id: string, query: BenefitQuery = {}) { const all = await this.complete(id, query); const limit = Math.min(50, Math.max(1, Number(query.limit) || 20)), offset = Math.max(0, Number(query.page) || 0) * limit; return { ...all, rows: all.rows.slice(offset, offset + limit) }; }
  async csv(id: string, query: BenefitQuery = {}) { const report = await this.complete(id, query); const cell = (v: unknown) => '"' + String(v ?? "").replace(/"/g, '""') + '"'; return "\uFEFF" + [["Pessoa", "CPF", "Benefício", "Competência", "Quantidade", "Valor unitário", "Gasto", "Data da entrega", "Responsável"], ...report.rows.map((r) => [r.nome, r.cpf, r.beneficio, r.mes, r.quantidade, r.valor_unitario ?? "", r.gasto ?? "", new Date(r.entregue_em).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }), r.responsavel])].map((row) => row.map(cell).join(";")).join("\r\n"); }
}
