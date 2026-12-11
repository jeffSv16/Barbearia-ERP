import type { Agendamento, Cliente } from "@/types/domain";

export type RetencaoItem = {
  cliente: Cliente;
  ultima: Agendamento;
  dias: number;
  contatoNestaAusencia: boolean;
};

function inicioDoDia(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function diasDesde(iso: string, agora = new Date()): number {
  const visita = inicioDoDia(new Date(iso));
  const hoje = inicioDoDia(agora);
  return Math.floor((hoje.getTime() - visita.getTime()) / 86_400_000);
}

/** Clientes com visita concluída antiga e sem horário futuro. */
export function listarAusentes(
  clientes: Cliente[],
  agendamentos: Agendamento[],
  diasMinimos: number,
  agora = new Date(),
): RetencaoItem[] {
  const hoje = inicioDoDia(agora);

  return clientes.flatMap((cliente) => {
    const doCliente = agendamentos.filter((a) => a.clienteId === cliente.id);
    const feitos = doCliente
      .filter((a) => a.status === "DONE")
      .sort((a, b) => +new Date(b.inicio) - +new Date(a.inicio));
    const ultima = feitos[0];
    if (!ultima) return [];

    const temFuturo = doCliente.some((a) => {
      if (a.status !== "SCHEDULED" && a.status !== "CONFIRMED") return false;
      return new Date(a.inicio) >= hoje;
    });
    if (temFuturo) return [];

    const dias = diasDesde(ultima.inicio, agora);
    if (dias < diasMinimos) return [];

    const contatoNestaAusencia = cliente.ultimoContatoRecuperacao
      ? new Date(cliente.ultimoContatoRecuperacao) > new Date(ultima.inicio)
      : false;

    return [{ cliente, ultima, dias, contatoNestaAusencia }];
  });
}

export function montarMensagem(
  template: string,
  vars: Record<string, string>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] ?? "");
}

export const MENSAGEM_PADRAO =
  "Oi {primeiroNome}! Aqui é da barbearia. Faz {dias} dias do seu último {servico} com {barbeiro}. Bora marcar de novo? Tenho horário essa semana.";
