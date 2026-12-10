import type { Agendamento, Profissional, Servico } from "@/types/domain";

export function calcularComissaoValor(
  profissional: Profissional | undefined,
  servicoId: string,
  valorCentavos: number,
): number {
  if (!profissional || valorCentavos <= 0) return 0;
  const regra = profissional.comissoesPorServico?.[servicoId];
  if (regra) {
    if (regra.tipo === "fixed") {
      return Math.min(valorCentavos, Math.max(0, Math.round(regra.valor)));
    }
    return Math.round((valorCentavos * regra.valor) / 100);
  }
  const pct = profissional.comissaoPadraoPct ?? 50;
  return Math.round((valorCentavos * pct) / 100);
}

export function getValorAgendamento(
  ag: Agendamento,
  servicos: Servico[],
): number {
  if (typeof ag.valorCobradoCentavos === "number") return ag.valorCobradoCentavos;
  return servicos.find((s) => s.id === ag.servicoId)?.precoCentavos ?? 0;
}

export function getComissaoAgendamento(
  ag: Agendamento,
  profissionais: Profissional[],
  servicos: Servico[],
): number {
  if (typeof ag.comissaoCentavos === "number") return ag.comissaoCentavos;
  const pro = profissionais.find((p) => p.id === ag.profissionalId);
  const valor = getValorAgendamento(ag, servicos);
  return calcularComissaoValor(pro, ag.servicoId, valor);
}
