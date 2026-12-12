import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createSeedState } from "@/data/seed";
import { createId } from "@/lib/id";
import { addMinutes, toDateInputValue } from "@/lib/dates";
import {
  calcularComissaoValor,
  getComissaoAgendamento,
  getValorAgendamento,
} from "@/lib/commissions";
import type {
  AcertoComissao,
  Agendamento,
  AjusteComissao,
  AjusteComissaoTipo,
  AppointmentStatus,
  Caixa,
  Cliente,
  ComissaoRegra,
  ErpState,
  Espera,
  LancamentoFinanceiro,
  Movimentacao,
  PaymentMethod,
  Profissional,
  Servico,
} from "@/types/domain";

const STORAGE_KEY = "barbearia.erp.v1";

export type StoreResult =
  | { ok: true; id?: string }
  | { ok: false; reason: string };

type ErpStore = {
  state: ErpState;
  resetDemo: () => void;
  upsertProfissional: (
    data: Omit<Profissional, "id" | "comissaoPadraoPct"> & {
      id?: string;
      comissaoPadraoPct?: number;
    },
  ) => StoreResult;
  updateRegrasComissao: (
    profissionalId: string,
    comissaoPadraoPct: number,
    comissoesPorServico: Record<string, ComissaoRegra>,
  ) => StoreResult;
  upsertServico: (data: Omit<Servico, "id"> & { id?: string }) => StoreResult;
  upsertCliente: (data: Omit<Cliente, "id" | "createdAt"> & { id?: string }) => StoreResult;
  registrarContatoRecuperacao: (clienteId: string) => StoreResult;
  desfazerContatoRecuperacao: (clienteId: string) => StoreResult;
  setOptOutRecuperacao: (clienteId: string, optOut: boolean) => StoreResult;
  createAgendamento: (input: {
    clienteId: string;
    profissionalId: string;
    servicoId: string;
    inicio: string;
    observacoes?: string;
    origem?: Agendamento["origem"];
  }) => StoreResult;
  updateAgendamentoStatus: (id: string, status: AppointmentStatus) => StoreResult;
  concluirEReceber: (
    agendamentoId: string,
    metodo: PaymentMethod,
    gorjetaCentavos?: number,
  ) => StoreResult;
  addAjusteComissao: (input: {
    profissionalId: string;
    tipo: AjusteComissaoTipo;
    valorCentavos: number;
    descricao: string;
    lancarNoCaixa?: boolean;
    metodo?: PaymentMethod;
  }) => StoreResult;
  deleteAjusteComissao: (ajusteId: string) => StoreResult;
  fecharAcertoComissao: (input: {
    profissionalId: string;
    periodoInicio: string;
    periodoFim: string;
    agendamentoIds: string[];
    ajusteIds: string[];
    metodoPagamento: PaymentMethod;
    observacoes?: string;
    lancarNoCaixa?: boolean;
  }) => StoreResult;
  abrirCaixa: (aberturaCentavos: number, observacoes?: string) => StoreResult;
  fecharCaixa: () => StoreResult;
  addMovimentacao: (input: Omit<Movimentacao, "id" | "createdAt">) => StoreResult;
  upsertLancamentoFinanceiro: (
    data: Omit<LancamentoFinanceiro, "id" | "createdAt" | "pagoEm"> & {
      id?: string;
      pagoEm?: string | null;
      lancarNoCaixa?: boolean;
    },
  ) => StoreResult;
  marcarLancamentoPago: (
    id: string,
    metodo: PaymentMethod,
    lancarNoCaixa?: boolean,
  ) => StoreResult;
  reabrirLancamentoFinanceiro: (id: string) => StoreResult;
  deleteLancamentoFinanceiro: (id: string) => StoreResult;
  duplicarLancamentoProximoMes: (id: string) => StoreResult;
  entrarNaFila: (input: {
    clienteId: string;
    servicoId: string;
    profissionalId: string | null;
    dia: string;
    observacoes?: string;
  }) => StoreResult;
  chamarDaFila: (esperaId: string) => StoreResult;
  desistirDaFila: (esperaId: string) => StoreResult;
  encaixarDaFila: (
    esperaId: string,
    profissionalId: string,
    inicio: string,
  ) => StoreResult;
  caixaAberto: Caixa | null;
};

const ErpContext = createContext<ErpStore | null>(null);

function normalizeState(raw: Partial<ErpState>): ErpState {
  const seed = createSeedState();
  const profissionais = (raw.profissionais ?? seed.profissionais).map((p) => ({
    ...p,
    comissaoPadraoPct:
      typeof p.comissaoPadraoPct === "number" ? p.comissaoPadraoPct : 50,
    comissoesPorServico: p.comissoesPorServico ?? {},
  }));

  return {
    profissionais,
    servicos: raw.servicos ?? seed.servicos,
    clientes: (raw.clientes ?? seed.clientes).map((c) => ({
      ...c,
      optOutRecuperacao: Boolean(c.optOutRecuperacao),
      ultimoContatoRecuperacao: c.ultimoContatoRecuperacao ?? null,
    })),
    agendamentos: raw.agendamentos ?? seed.agendamentos,
    caixas: raw.caixas ?? seed.caixas,
    ajustesComissao: raw.ajustesComissao ?? [],
    acertosComissao: raw.acertosComissao ?? [],
    lancamentosFinanceiros:
      raw.lancamentosFinanceiros ?? seed.lancamentosFinanceiros,
    filaEspera: (raw.filaEspera ?? seed.filaEspera)
      .filter((item) =>
        (raw.clientes ?? seed.clientes).some((c) => c.id === item.clienteId),
      )
      .map((item) => ({
        ...item,
        profissionalId: item.profissionalId ?? null,
        observacoes: item.observacoes ?? "",
        chamadoEm: item.chamadoEm ?? null,
      })),
  };
}

function loadState(): ErpState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<ErpState>;
    if (!parsed?.profissionais || !parsed?.agendamentos) return createSeedState();
    return normalizeState(parsed);
  } catch {
    return createSeedState();
  }
}

function overlaps(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function ErpProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ErpState>(() => loadState());
  const stateRef = useRef(state);
  stateRef.current = state;

  function commit(recipe: (prev: ErpState) => ErpState) {
    const next = recipe(stateRef.current);
    stateRef.current = next;
    setState(next);
  }

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const caixaAberto = state.caixas.find((c) => !c.fechadoEm) ?? null;

  const value: ErpStore = {
    state,
    caixaAberto,

    resetDemo() {
      const next = createSeedState();
      setState(next);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    },

    upsertProfissional(data) {
      if (!data.nome.trim()) return { ok: false, reason: "Informe o nome do profissional." };
      const pct =
        typeof data.comissaoPadraoPct === "number"
          ? Math.min(100, Math.max(0, data.comissaoPadraoPct))
          : 50;
      const id = data.id ?? createId("pro");
      setState((prev) => {
        if (data.id) {
          return {
            ...prev,
            profissionais: prev.profissionais.map((p) =>
              p.id === data.id
                ? {
                    ...p,
                    nome: data.nome.trim(),
                    especialidade: data.especialidade.trim(),
                    ativo: data.ativo,
                    cor: data.cor,
                    comissaoPadraoPct:
                      typeof data.comissaoPadraoPct === "number"
                        ? pct
                        : p.comissaoPadraoPct,
                    comissoesPorServico:
                      data.comissoesPorServico ?? p.comissoesPorServico ?? {},
                  }
                : p,
            ),
          };
        }
        return {
          ...prev,
          profissionais: [
            ...prev.profissionais,
            {
              id,
              nome: data.nome.trim(),
              especialidade: data.especialidade.trim(),
              ativo: data.ativo,
              cor: data.cor,
              comissaoPadraoPct: pct,
              comissoesPorServico: data.comissoesPorServico ?? {},
            },
          ],
        };
      });
      return { ok: true, id };
    },

    updateRegrasComissao(profissionalId, comissaoPadraoPct, comissoesPorServico) {
      if (comissaoPadraoPct < 0 || comissaoPadraoPct > 100) {
        return { ok: false, reason: "Percentual padrão deve ficar entre 0% e 100%." };
      }
      setState((prev) => ({
        ...prev,
        profissionais: prev.profissionais.map((p) =>
          p.id === profissionalId
            ? {
                ...p,
                comissaoPadraoPct,
                comissoesPorServico,
              }
            : p,
        ),
      }));
      return { ok: true };
    },

    upsertServico(data) {
      if (!data.nome.trim()) return { ok: false, reason: "Informe o nome do serviço." };
      if (data.duracaoMin < 10) return { ok: false, reason: "Duração mínima: 10 minutos." };
      if (data.precoCentavos < 0) return { ok: false, reason: "Preço inválido." };
      const id = data.id ?? createId("svc");
      setState((prev) => {
        if (data.id) {
          return {
            ...prev,
            servicos: prev.servicos.map((s) =>
              s.id === data.id
                ? {
                    ...s,
                    nome: data.nome.trim(),
                    descricao: data.descricao.trim(),
                    duracaoMin: data.duracaoMin,
                    precoCentavos: data.precoCentavos,
                    ativo: data.ativo,
                  }
                : s,
            ),
          };
        }
        return {
          ...prev,
          servicos: [
            ...prev.servicos,
            {
              id,
              nome: data.nome.trim(),
              descricao: data.descricao.trim(),
              duracaoMin: data.duracaoMin,
              precoCentavos: data.precoCentavos,
              ativo: data.ativo,
            },
          ],
        };
      });
      return { ok: true, id };
    },

    upsertCliente(data) {
      const telefone = data.telefone.replace(/\D/g, "");
      if (!data.nome.trim()) return { ok: false, reason: "Informe o nome do cliente." };
      if (telefone.length < 10) {
        return { ok: false, reason: "WhatsApp precisa ter DDD + número." };
      }
      const prev = stateRef.current;
      const duplicado = prev.clientes.find(
        (c) => c.telefone.replace(/\D/g, "") === telefone && c.id !== data.id,
      );
      if (duplicado) {
        return { ok: false, reason: `Esse WhatsApp já está em ${duplicado.nome}.` };
      }

      const id = data.id ?? createId("cli");
      commit((current) => {
        if (data.id) {
          return {
            ...current,
            clientes: current.clientes.map((c) =>
              c.id === data.id
                ? {
                    ...c,
                    nome: data.nome.trim(),
                    telefone,
                    aniversario: data.aniversario.trim(),
                    observacoes: data.observacoes.trim(),
                    preferencias: data.preferencias.trim(),
                  }
                : c,
            ),
          };
        }
        return {
          ...current,
          clientes: [
            ...current.clientes,
            {
              id,
              nome: data.nome.trim(),
              telefone,
              aniversario: data.aniversario.trim(),
              observacoes: data.observacoes.trim(),
              preferencias: data.preferencias.trim(),
              createdAt: new Date().toISOString(),
            },
          ],
        };
      });
      return { ok: true, id };
    },

    registrarContatoRecuperacao(clienteId) {
      const cliente = stateRef.current.clientes.find((c) => c.id === clienteId);
      if (!cliente) return { ok: false, reason: "Cliente não encontrado." };
      if (cliente.optOutRecuperacao) {
        return { ok: false, reason: "Esse cliente pediu para não receber contato." };
      }
      const agora = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        clientes: prev.clientes.map((c) =>
          c.id === clienteId ? { ...c, ultimoContatoRecuperacao: agora } : c,
        ),
      }));
      return { ok: true };
    },

    desfazerContatoRecuperacao(clienteId) {
      const cliente = stateRef.current.clientes.find((c) => c.id === clienteId);
      if (!cliente) return { ok: false, reason: "Cliente não encontrado." };
      setState((prev) => ({
        ...prev,
        clientes: prev.clientes.map((c) =>
          c.id === clienteId ? { ...c, ultimoContatoRecuperacao: null } : c,
        ),
      }));
      return { ok: true };
    },

    setOptOutRecuperacao(clienteId, optOut) {
      const cliente = stateRef.current.clientes.find((c) => c.id === clienteId);
      if (!cliente) return { ok: false, reason: "Cliente não encontrado." };
      setState((prev) => ({
        ...prev,
        clientes: prev.clientes.map((c) =>
          c.id === clienteId ? { ...c, optOutRecuperacao: optOut } : c,
        ),
      }));
      return { ok: true };
    },

    createAgendamento(input) {
      const prev = stateRef.current;
      const servico = prev.servicos.find((s) => s.id === input.servicoId);
      const profissional = prev.profissionais.find((p) => p.id === input.profissionalId);
      const cliente = prev.clientes.find((c) => c.id === input.clienteId);

      if (!cliente) return { ok: false, reason: "Escolha o cliente." };
      if (!profissional?.ativo) return { ok: false, reason: "Escolha um barbeiro ativo." };
      if (!servico?.ativo) return { ok: false, reason: "Escolha um serviço ativo." };

      const inicio = new Date(input.inicio);
      if (Number.isNaN(inicio.getTime())) {
        return { ok: false, reason: "Horário inválido." };
      }
      const fim = addMinutes(inicio, servico.duracaoMin);

      const conflito = prev.agendamentos.find((a) => {
        if (a.profissionalId !== input.profissionalId) return false;
        if (a.status === "CANCELED" || a.status === "NO_SHOW") return false;
        return overlaps(inicio, fim, new Date(a.inicio), new Date(a.fim));
      });
      if (conflito) {
        return {
          ok: false,
          reason: `${profissional.nome} já tem horário nesse intervalo.`,
        };
      }

      const agendamento: Agendamento = {
        id: createId("ag"),
        clienteId: input.clienteId,
        profissionalId: input.profissionalId,
        servicoId: input.servicoId,
        inicio: inicio.toISOString(),
        fim: fim.toISOString(),
        status: "SCHEDULED",
        observacoes: input.observacoes?.trim() ?? "",
        origem: input.origem ?? "erp",
        createdAt: new Date().toISOString(),
      };

      commit((current) => ({
        ...current,
        agendamentos: [...current.agendamentos, agendamento],
      }));
      return { ok: true, id: agendamento.id };
    },

    entrarNaFila(input) {
      const prev = stateRef.current;
      const cliente = prev.clientes.find((c) => c.id === input.clienteId);
      const servico = prev.servicos.find((s) => s.id === input.servicoId);
      if (!cliente) return { ok: false, reason: "Escolha o cliente." };
      if (!servico?.ativo) return { ok: false, reason: "Escolha um serviço ativo." };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dia)) {
        return { ok: false, reason: "Dia da fila inválido." };
      }
      if (input.profissionalId) {
        const profissional = prev.profissionais.find((p) => p.id === input.profissionalId);
        if (!profissional?.ativo) {
          return { ok: false, reason: "Escolha um barbeiro ativo." };
        }
      }
      const jaNaFila = prev.filaEspera.some(
        (item) =>
          item.clienteId === input.clienteId &&
          item.dia === input.dia &&
          (item.status === "ESPERANDO" || item.status === "CHAMADO"),
      );
      if (jaNaFila) {
        return { ok: false, reason: "Esse cliente já está na fila desse dia." };
      }

      const id = createId("esp");
      const espera: Espera = {
        id,
        clienteId: input.clienteId,
        servicoId: input.servicoId,
        profissionalId: input.profissionalId,
        dia: input.dia,
        chegadaEm: new Date().toISOString(),
        status: "ESPERANDO",
        observacoes: input.observacoes?.trim() ?? "",
        chamadoEm: null,
      };
      commit((current) => ({
        ...current,
        filaEspera: [...current.filaEspera, espera],
      }));
      return { ok: true, id };
    },

    chamarDaFila(esperaId) {
      const espera = stateRef.current.filaEspera.find((item) => item.id === esperaId);
      if (!espera) return { ok: false, reason: "Essa espera não está na fila." };
      if (espera.status === "ENCAIXADO" || espera.status === "DESISTIU") {
        return { ok: false, reason: "Essa espera já saiu da fila." };
      }
      setState((current) => ({
        ...current,
        filaEspera: current.filaEspera.map((item) =>
          item.id === esperaId
            ? { ...item, status: "CHAMADO", chamadoEm: new Date().toISOString() }
            : item,
        ),
      }));
      return { ok: true };
    },

    desistirDaFila(esperaId) {
      const espera = stateRef.current.filaEspera.find((item) => item.id === esperaId);
      if (!espera) return { ok: false, reason: "Essa espera não está na fila." };
      if (espera.status === "ENCAIXADO") {
        return { ok: false, reason: "Esse cliente já foi encaixado na agenda." };
      }
      if (espera.status === "DESISTIU") {
        return { ok: false, reason: "Essa desistência já foi registrada." };
      }
      setState((current) => ({
        ...current,
        filaEspera: current.filaEspera.map((item) =>
          item.id === esperaId ? { ...item, status: "DESISTIU" } : item,
        ),
      }));
      return { ok: true };
    },

    encaixarDaFila(esperaId, profissionalId, inicioIso) {
      const prev = stateRef.current;
      const espera = prev.filaEspera.find((item) => item.id === esperaId);
      if (!espera) return { ok: false, reason: "Essa espera não está na fila." };
      if (espera.status === "ENCAIXADO") {
        return { ok: false, reason: "Esse cliente já foi encaixado." };
      }
      if (espera.status === "DESISTIU") {
        return { ok: false, reason: "Esse cliente desistiu da espera." };
      }

      const servico = prev.servicos.find((s) => s.id === espera.servicoId);
      const profissional = prev.profissionais.find((p) => p.id === profissionalId);
      const cliente = prev.clientes.find((c) => c.id === espera.clienteId);
      if (!cliente) return { ok: false, reason: "Cliente não encontrado." };
      if (!profissional?.ativo) return { ok: false, reason: "Escolha um barbeiro ativo." };
      if (!servico?.ativo) return { ok: false, reason: "Serviço não encontrado." };

      const inicio = new Date(inicioIso);
      if (Number.isNaN(inicio.getTime())) {
        return { ok: false, reason: "Horário inválido." };
      }
      const fim = addMinutes(inicio, servico.duracaoMin);
      const conflito = prev.agendamentos.find((a) => {
        if (a.profissionalId !== profissionalId) return false;
        if (a.status === "CANCELED" || a.status === "NO_SHOW") return false;
        return overlaps(inicio, fim, new Date(a.inicio), new Date(a.fim));
      });
      if (conflito) {
        return {
          ok: false,
          reason: `${profissional.nome} já tem horário nesse intervalo.`,
        };
      }

      const agendamentoId = createId("ag");
      const agendamento: Agendamento = {
        id: agendamentoId,
        clienteId: espera.clienteId,
        profissionalId,
        servicoId: espera.servicoId,
        inicio: inicio.toISOString(),
        fim: fim.toISOString(),
        status: "SCHEDULED",
        observacoes: espera.observacoes.trim() || "Encaixe da fila de espera.",
        origem: "erp",
        createdAt: new Date().toISOString(),
      };

      setState((current) => ({
        ...current,
        agendamentos: [...current.agendamentos, agendamento],
        filaEspera: current.filaEspera.map((item) =>
          item.id === esperaId
            ? {
                ...item,
                status: "ENCAIXADO",
                profissionalId,
                agendamentoId,
              }
            : item,
        ),
      }));
      return { ok: true, id: agendamentoId };
    },

    updateAgendamentoStatus(id, status) {
      const ag = stateRef.current.agendamentos.find((a) => a.id === id);
      if (!ag) return { ok: false, reason: "Agendamento não encontrado." };
      setState((prev) => ({
        ...prev,
        agendamentos: prev.agendamentos.map((a) =>
          a.id === id ? { ...a, status } : a,
        ),
      }));
      return { ok: true };
    },

    concluirEReceber(agendamentoId, metodo, gorjetaCentavos = 0) {
      const prev = stateRef.current;
      const aberto = prev.caixas.find((c) => !c.fechadoEm);
      if (!aberto) return { ok: false, reason: "Abra o caixa antes de receber." };

      const ag = prev.agendamentos.find((a) => a.id === agendamentoId);
      if (!ag) return { ok: false, reason: "Agendamento não encontrado." };
      if (ag.status === "DONE") {
        return { ok: false, reason: "Esse atendimento já foi concluído." };
      }
      if (ag.status === "CANCELED" || ag.status === "NO_SHOW") {
        return { ok: false, reason: "Reabra o horário antes de receber." };
      }

      const servico = prev.servicos.find((s) => s.id === ag.servicoId);
      if (!servico) return { ok: false, reason: "Serviço não encontrado." };
      const profissional = prev.profissionais.find((p) => p.id === ag.profissionalId);
      const cliente = prev.clientes.find((c) => c.id === ag.clienteId);
      const jaLancou = aberto.movimentacoes.some(
        (m) => m.agendamentoId === agendamentoId,
      );
      if (jaLancou) {
        return { ok: false, reason: "Esse atendimento já entrou no caixa." };
      }

      const gorjeta = Math.max(0, Math.round(gorjetaCentavos));
      const comissaoCentavos = calcularComissaoValor(
        profissional,
        servico.id,
        servico.precoCentavos,
      );
      const totalCaixa = servico.precoCentavos + gorjeta;

      setState((current) => ({
        ...current,
        agendamentos: current.agendamentos.map((a) =>
          a.id === agendamentoId
            ? {
                ...a,
                status: "DONE",
                valorCobradoCentavos: servico.precoCentavos,
                comissaoCentavos,
                gorjetaCentavos: gorjeta,
                metodoPagamento: metodo,
              }
            : a,
        ),
        caixas: current.caixas.map((c) =>
          c.id === aberto.id
            ? {
                ...c,
                movimentacoes: [
                  ...c.movimentacoes,
                  {
                    id: createId("mov"),
                    tipo: "IN",
                    valorCentavos: totalCaixa,
                    metodo,
                    descricao: `${servico.nome} — ${cliente?.nome ?? "cliente"}${gorjeta > 0 ? ` (+ gorjeta)` : ""}`,
                    agendamentoId,
                    profissionalId: ag.profissionalId,
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : c,
        ),
      }));

      return { ok: true };
    },

    addAjusteComissao(input) {
      const prev = stateRef.current;
      const pro = prev.profissionais.find((p) => p.id === input.profissionalId);
      if (!pro) return { ok: false, reason: "Escolha o profissional." };
      if (input.valorCentavos <= 0) {
        return { ok: false, reason: "Informe um valor maior que zero." };
      }
      if (!input.descricao.trim()) {
        return { ok: false, reason: "Descreva o ajuste." };
      }

      const aberto = prev.caixas.find((c) => !c.fechadoEm);
      if (input.lancarNoCaixa && !aberto) {
        return { ok: false, reason: "Abra o caixa para lançar a saída." };
      }

      const ajuste: AjusteComissao = {
        id: createId("aj"),
        profissionalId: input.profissionalId,
        tipo: input.tipo,
        valorCentavos: Math.round(input.valorCentavos),
        descricao: input.descricao.trim(),
        data: new Date().toISOString(),
      };

      setState((current) => ({
        ...current,
        ajustesComissao: [ajuste, ...current.ajustesComissao],
        caixas:
          input.lancarNoCaixa && aberto
            ? current.caixas.map((c) =>
                c.id === aberto.id
                  ? {
                      ...c,
                      movimentacoes: [
                        ...c.movimentacoes,
                        {
                          id: createId("mov"),
                          tipo: input.tipo === "VALE" ? "OUT" : "IN",
                          valorCentavos: ajuste.valorCentavos,
                          metodo: input.metodo ?? "dinheiro",
                          descricao: `${input.tipo === "VALE" ? "Vale" : "Gorjeta"} — ${pro.nome}: ${ajuste.descricao}`,
                          profissionalId: pro.id,
                          createdAt: new Date().toISOString(),
                        },
                      ],
                    }
                  : c,
              )
            : current.caixas,
      }));
      return { ok: true, id: ajuste.id };
    },

    deleteAjusteComissao(ajusteId) {
      const aj = stateRef.current.ajustesComissao.find((a) => a.id === ajusteId);
      if (!aj) return { ok: false, reason: "Ajuste não encontrado." };
      if (aj.acertoId) {
        return { ok: false, reason: "Ajuste já fechado em um acerto pago." };
      }
      setState((prev) => ({
        ...prev,
        ajustesComissao: prev.ajustesComissao.filter((a) => a.id !== ajusteId),
      }));
      return { ok: true };
    },

    fecharAcertoComissao(input) {
      const prev = stateRef.current;
      const pro = prev.profissionais.find((p) => p.id === input.profissionalId);
      if (!pro) return { ok: false, reason: "Profissional não encontrado." };

      const ags = prev.agendamentos.filter(
        (a) =>
          input.agendamentoIds.includes(a.id) &&
          a.profissionalId === pro.id &&
          a.status === "DONE" &&
          !a.acertoId,
      );
      const ajs = prev.ajustesComissao.filter(
        (a) =>
          input.ajusteIds.includes(a.id) &&
          a.profissionalId === pro.id &&
          !a.acertoId,
      );

      if (ags.length === 0 && ajs.length === 0) {
        return { ok: false, reason: "Não há itens pendentes para fechar neste período." };
      }

      const aberto = prev.caixas.find((c) => !c.fechadoEm);
      if (input.lancarNoCaixa && !aberto) {
        return { ok: false, reason: "Abra o caixa para lançar o pagamento do acerto." };
      }

      const brutoServicosCentavos = ags.reduce(
        (acc, a) => acc + getValorAgendamento(a, prev.servicos),
        0,
      );
      const comissaoServicosCentavos = ags.reduce(
        (acc, a) =>
          acc + getComissaoAgendamento(a, prev.profissionais, prev.servicos),
        0,
      );
      const gorjetasAtendimentos = ags.reduce(
        (acc, a) => acc + (a.gorjetaCentavos ?? 0),
        0,
      );
      const gorjetasAvulsas = ajs
        .filter((a) => a.tipo === "GORJETA")
        .reduce((acc, a) => acc + a.valorCentavos, 0);
      const valesCentavos = ajs
        .filter((a) => a.tipo === "VALE")
        .reduce((acc, a) => acc + a.valorCentavos, 0);

      const gorjetasCentavos = gorjetasAtendimentos + gorjetasAvulsas;
      const totalLiquidoCentavos = Math.max(
        0,
        comissaoServicosCentavos + gorjetasCentavos - valesCentavos,
      );

      const acertoId = createId("ac");
      const acerto: AcertoComissao = {
        id: acertoId,
        profissionalId: pro.id,
        periodoInicio: input.periodoInicio,
        periodoFim: input.periodoFim,
        qtdAtendimentos: ags.length,
        brutoServicosCentavos,
        comissaoServicosCentavos,
        gorjetasCentavos,
        valesCentavos,
        totalLiquidoCentavos,
        metodoPagamento: input.metodoPagamento,
        observacoes: input.observacoes?.trim() ?? "",
        pagoEm: new Date().toISOString(),
        agendamentoIds: ags.map((a) => a.id),
        ajusteIds: ajs.map((a) => a.id),
      };

      const agSet = new Set(acerto.agendamentoIds);
      const ajSet = new Set(acerto.ajusteIds);

      setState((current) => ({
        ...current,
        agendamentos: current.agendamentos.map((a) =>
          agSet.has(a.id)
            ? {
                ...a,
                valorCobradoCentavos: getValorAgendamento(a, current.servicos),
                comissaoCentavos: getComissaoAgendamento(
                  a,
                  current.profissionais,
                  current.servicos,
                ),
                acertoId,
              }
            : a,
        ),
        ajustesComissao: current.ajustesComissao.map((a) =>
          ajSet.has(a.id) ? { ...a, acertoId } : a,
        ),
        acertosComissao: [acerto, ...current.acertosComissao],
        caixas:
          input.lancarNoCaixa && aberto && totalLiquidoCentavos > 0
            ? current.caixas.map((c) =>
                c.id === aberto.id
                  ? {
                      ...c,
                      movimentacoes: [
                        ...c.movimentacoes,
                        {
                          id: createId("mov"),
                          tipo: "OUT",
                          valorCentavos: totalLiquidoCentavos,
                          metodo: input.metodoPagamento,
                          descricao: `Acerto comissão — ${pro.nome} (${input.periodoInicio} a ${input.periodoFim})`,
                          profissionalId: pro.id,
                          createdAt: new Date().toISOString(),
                        },
                      ],
                    }
                  : c,
              )
            : current.caixas,
      }));

      return { ok: true, id: acertoId };
    },

    abrirCaixa(aberturaCentavos, observacoes = "") {
      if (aberturaCentavos < 0) return { ok: false, reason: "Valor de abertura inválido." };
      if (stateRef.current.caixas.some((c) => !c.fechadoEm)) {
        return { ok: false, reason: "Já existe um caixa aberto." };
      }
      const caixa: Caixa = {
        id: createId("cx"),
        abertoEm: new Date().toISOString(),
        fechadoEm: null,
        aberturaCentavos,
        observacoes: observacoes.trim(),
        movimentacoes: [],
      };
      setState((prev) => ({ ...prev, caixas: [caixa, ...prev.caixas] }));
      return { ok: true };
    },

    fecharCaixa() {
      if (!stateRef.current.caixas.some((c) => !c.fechadoEm)) {
        return { ok: false, reason: "Nenhum caixa aberto." };
      }
      setState((prev) => ({
        ...prev,
        caixas: prev.caixas.map((c) =>
          !c.fechadoEm ? { ...c, fechadoEm: new Date().toISOString() } : c,
        ),
      }));
      return { ok: true };
    },

    addMovimentacao(input) {
      const aberto = stateRef.current.caixas.find((c) => !c.fechadoEm);
      if (!aberto) return { ok: false, reason: "Nenhum caixa aberto." };
      if (input.valorCentavos <= 0) {
        return { ok: false, reason: "Informe um valor maior que zero." };
      }
      if (!input.descricao.trim()) {
        return { ok: false, reason: "Descreva o lançamento." };
      }

      setState((prev) => ({
        ...prev,
        caixas: prev.caixas.map((c) =>
          c.id === aberto.id
            ? {
                ...c,
                movimentacoes: [
                  ...c.movimentacoes,
                  {
                    id: createId("mov"),
                    tipo: input.tipo,
                    valorCentavos: input.valorCentavos,
                    metodo: input.metodo,
                    descricao: input.descricao.trim(),
                    agendamentoId: input.agendamentoId,
                    profissionalId: input.profissionalId,
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : c,
        ),
      }));
      return { ok: true };
    },

    upsertLancamentoFinanceiro(data) {
      if (!data.descricao.trim()) {
        return { ok: false, reason: "Informe a descrição do lançamento." };
      }
      if (data.valorCentavos <= 0) {
        return { ok: false, reason: "Informe um valor maior que zero." };
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.vencimento)) {
        return { ok: false, reason: "Informe uma data de vencimento válida." };
      }

      const prev = stateRef.current;
      const aberto = prev.caixas.find((c) => !c.fechadoEm);
      if (data.lancarNoCaixa && data.status === "PAGO" && !aberto) {
        return { ok: false, reason: "Abra o caixa para lançar o pagamento." };
      }

      const id = data.id ?? createId("fin");
      const pagoEm =
        data.status === "PAGO"
          ? data.pagoEm || toDateInputValue(new Date())
          : null;

      setState((current) => {
        const nextList = data.id
          ? current.lancamentosFinanceiros.map((l) =>
              l.id === data.id
                ? {
                    ...l,
                    tipo: data.tipo,
                    categoria: data.categoria,
                    descricao: data.descricao.trim(),
                    valorCentavos: Math.round(data.valorCentavos),
                    vencimento: data.vencimento,
                    pagoEm,
                    status: data.status,
                    metodo: data.metodo,
                    recorrente: data.recorrente,
                    observacoes: data.observacoes.trim(),
                  }
                : l,
            )
          : [
              {
                id,
                tipo: data.tipo,
                categoria: data.categoria,
                descricao: data.descricao.trim(),
                valorCentavos: Math.round(data.valorCentavos),
                vencimento: data.vencimento,
                pagoEm,
                status: data.status,
                metodo: data.metodo,
                recorrente: data.recorrente,
                observacoes: data.observacoes.trim(),
                createdAt: new Date().toISOString(),
              },
              ...current.lancamentosFinanceiros,
            ];

        const nextCaixas =
          !data.id && data.lancarNoCaixa && data.status === "PAGO" && aberto
            ? current.caixas.map((c) =>
                c.id === aberto.id
                  ? {
                      ...c,
                      movimentacoes: [
                        ...c.movimentacoes,
                        {
                          id: createId("mov"),
                          tipo: (data.tipo === "RECEITA" ? "IN" : "OUT") as "IN" | "OUT",
                          valorCentavos: Math.round(data.valorCentavos),
                          metodo: data.metodo,
                          descricao: `${data.tipo === "RECEITA" ? "Receita" : "Despesa"}: ${data.descricao.trim()}`,
                          createdAt: new Date().toISOString(),
                        },
                      ],
                    }
                  : c,
              )
            : current.caixas;

        return {
          ...current,
          lancamentosFinanceiros: nextList,
          caixas: nextCaixas,
        };
      });

      return { ok: true, id };
    },

    marcarLancamentoPago(id, metodo, lancarNoCaixa = false) {
      const prev = stateRef.current;
      const item = prev.lancamentosFinanceiros.find((l) => l.id === id);
      if (!item) return { ok: false, reason: "Lançamento não encontrado." };
      if (item.status === "PAGO") {
        return { ok: false, reason: "Este lançamento já está pago." };
      }

      const aberto = prev.caixas.find((c) => !c.fechadoEm);
      if (lancarNoCaixa && !aberto) {
        return { ok: false, reason: "Abra o caixa para registrar no movimento do dia." };
      }

      const hoje = toDateInputValue(new Date());
      setState((current) => ({
        ...current,
        lancamentosFinanceiros: current.lancamentosFinanceiros.map((l) =>
          l.id === id
            ? { ...l, status: "PAGO", pagoEm: hoje, metodo }
            : l,
        ),
        caixas:
          lancarNoCaixa && aberto
            ? current.caixas.map((c) =>
                c.id === aberto.id
                  ? {
                      ...c,
                      movimentacoes: [
                        ...c.movimentacoes,
                        {
                          id: createId("mov"),
                          tipo: (item.tipo === "RECEITA" ? "IN" : "OUT") as "IN" | "OUT",
                          valorCentavos: item.valorCentavos,
                          metodo,
                          descricao: `${item.tipo === "RECEITA" ? "Receita" : "Despesa"}: ${item.descricao}`,
                          createdAt: new Date().toISOString(),
                        },
                      ],
                    }
                  : c,
              )
            : current.caixas,
      }));
      return { ok: true };
    },

    reabrirLancamentoFinanceiro(id) {
      const item = stateRef.current.lancamentosFinanceiros.find((l) => l.id === id);
      if (!item) return { ok: false, reason: "Lançamento não encontrado." };
      setState((prev) => ({
        ...prev,
        lancamentosFinanceiros: prev.lancamentosFinanceiros.map((l) =>
          l.id === id ? { ...l, status: "PENDENTE", pagoEm: null } : l,
        ),
      }));
      return { ok: true };
    },

    deleteLancamentoFinanceiro(id) {
      const exists = stateRef.current.lancamentosFinanceiros.some((l) => l.id === id);
      if (!exists) return { ok: false, reason: "Lançamento não encontrado." };
      setState((prev) => ({
        ...prev,
        lancamentosFinanceiros: prev.lancamentosFinanceiros.filter((l) => l.id !== id),
      }));
      return { ok: true };
    },

    duplicarLancamentoProximoMes(id) {
      const item = stateRef.current.lancamentosFinanceiros.find((l) => l.id === id);
      if (!item) return { ok: false, reason: "Lançamento não encontrado." };
      const d = new Date(`${item.vencimento}T12:00:00`);
      d.setMonth(d.getMonth() + 1);
      const nextId = createId("fin");
      const clone: LancamentoFinanceiro = {
        ...item,
        id: nextId,
        vencimento: toDateInputValue(d),
        pagoEm: null,
        status: "PENDENTE",
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        lancamentosFinanceiros: [clone, ...prev.lancamentosFinanceiros],
      }));
      return { ok: true, id: nextId };
    },
  };

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp(): ErpStore {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error("useErp precisa estar dentro de ErpProvider");
  return ctx;
}
