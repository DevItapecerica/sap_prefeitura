import { BeneficiosController } from "../interface/beneficios.controller.js";
import {
  makeConsultarBeneficiosParticipacao,
  makeEntregarBeneficios,
  makeConsultarHistoricoBeneficios,
  makeEstornarBeneficios,
  makeConsultarRelatorioBeneficios,
  makeExportarRelatorioBeneficios,
  makeGerenciarBeneficios,
  makeRelatorioFinanceiroBeneficios,
} from "./beneficios.factories.js";

export const makeBeneficiosController = () =>
  new BeneficiosController({
    preview: makeConsultarBeneficiosParticipacao(),
    deliver: makeEntregarBeneficios(),
    history: makeConsultarHistoricoBeneficios(),
    reverse: makeEstornarBeneficios(),
    report: makeConsultarRelatorioBeneficios(),
    csv: makeExportarRelatorioBeneficios(),
    control: makeGerenciarBeneficios(),
    financial: makeRelatorioFinanceiroBeneficios(),
  });
