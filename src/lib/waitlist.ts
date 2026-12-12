import type { Agendamento, Profissional } from "@/types/domain";
import { addMinutes, combineDateAndTime, toDateInputValue } from "@/lib/dates";

/** Casa abre 8h e fecha 19h. O encaixe anda de 15 em 15 minutos. */
export const ABERTURA_MIN = 8 * 60;
export const FECHAMENTO_MIN = 19 * 60;
const PASSO_MIN = 15;

export type SugestaoEncaixe = {
  profissionalId: string;
  inicio: Date;
  fim: Date;
};

function minutosDoDia(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

function horario(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function bloqueiaCadeira(status: Agendamento["status"]): boolean {
  return status !== "CANCELED" && status !== "NO_SHOW";
}

function primeiroLivre(
  agendamentos: Agendamento[],
  profissionalId: string,
  dia: string,
  duracaoMin: number,
  agora: Date,
): Date | null {
  const hoje = toDateInputValue(agora);
  if (dia < hoje) return null;
  if (duracaoMin <= 0 || duracaoMin > FECHAMENTO_MIN - ABERTURA_MIN) return null;

  let cursor = ABERTURA_MIN;
  if (dia === hoje) {
    const agoraMin = minutosDoDia(agora);
    const arredondado = Math.ceil(agoraMin / PASSO_MIN) * PASSO_MIN;
    cursor = Math.max(ABERTURA_MIN, arredondado);
  }

  const blocos = agendamentos
    .filter((a) => a.profissionalId === profissionalId && bloqueiaCadeira(a.status))
    .map((a) => ({
      start: new Date(a.inicio).getTime(),
      end: new Date(a.fim).getTime(),
    }));

  while (cursor + duracaoMin <= FECHAMENTO_MIN) {
    const inicio = combineDateAndTime(dia, horario(cursor));
    const fim = addMinutes(inicio, duracaoMin);
    const ocupado = blocos.some(
      (b) => inicio.getTime() < b.end && b.start < fim.getTime(),
    );
    if (!ocupado) return inicio;
    cursor += PASSO_MIN;
  }
  return null;
}

/** Próximo buraco do barbeiro pedido, ou do primeiro da equipe que ficar livre. */
export function sugerirEncaixe(
  agendamentos: Agendamento[],
  profissionais: Profissional[],
  dia: string,
  duracaoMin: number,
  profissionalId: string | null,
  agora = new Date(),
): SugestaoEncaixe | null {
  const candidatos = profissionalId
    ? profissionais.filter((p) => p.id === profissionalId && p.ativo)
    : profissionais.filter((p) => p.ativo);

  let melhor: (SugestaoEncaixe & { ocupacao: number }) | null = null;
  for (const profissional of candidatos) {
    const inicio = primeiroLivre(
      agendamentos,
      profissional.id,
      dia,
      duracaoMin,
      agora,
    );
    if (!inicio) continue;
    const ocupacao = agendamentos
      .filter(
        (a) =>
          a.profissionalId === profissional.id &&
          bloqueiaCadeira(a.status) &&
          toDateInputValue(new Date(a.inicio)) === dia,
      )
      .reduce(
        (acc, a) => acc + (new Date(a.fim).getTime() - new Date(a.inicio).getTime()) / 60_000,
        0,
      );
    const melhorInicio = melhor?.inicio.getTime() ?? Number.POSITIVE_INFINITY;
    const cabeAntes = inicio.getTime() < melhorInicio;
    const empateMaisLivre =
      inicio.getTime() === melhorInicio && ocupacao < (melhor?.ocupacao ?? Number.POSITIVE_INFINITY);
    if (cabeAntes || empateMaisLivre) {
      melhor = {
        profissionalId: profissional.id,
        inicio,
        fim: addMinutes(inicio, duracaoMin),
        ocupacao,
      };
    }
  }
  return melhor;
}

export function minutosNaFila(chegadaEm: string, agora = new Date()): number {
  return Math.max(
    0,
    Math.floor((agora.getTime() - new Date(chegadaEm).getTime()) / 60_000),
  );
}

export function textoEspera(minutos: number): string {
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto ? `${horas}h ${resto}min` : `${horas}h`;
}
