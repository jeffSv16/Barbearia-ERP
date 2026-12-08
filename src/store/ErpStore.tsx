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
import { addMinutes } from "@/lib/dates";
import type {
  Agendamento,
  AppointmentStatus,
  Caixa,
  Cliente,
  ErpState,
  Movimentacao,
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
  upsertProfissional: (data: Omit<Profissional, "id"> & { id?: string }) => StoreResult;
  upsertServico: (data: Omit<Servico, "id"> & { id?: string }) => StoreResult;
  upsertCliente: (data: Omit<Cliente, "id" | "createdAt"> & { id?: string }) => StoreResult;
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
    metodo: Movimentacao["metodo"],
  ) => StoreResult;
  abrirCaixa: (aberturaCentavos: number, observacoes?: string) => StoreResult;
  fecharCaixa: () => StoreResult;
  addMovimentacao: (input: Omit<Movimentacao, "id" | "createdAt">) => StoreResult;
  caixaAberto: Caixa | null;
};

const ErpContext = createContext<ErpStore | null>(null);

function loadState(): ErpState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as ErpState;
    if (!parsed?.profissionais || !parsed?.agendamentos) return createSeedState();
    return parsed;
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
            },
          ],
        };
      });
      return { ok: true, id };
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
      setState((current) => {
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

      setState((current) => ({
        ...current,
        agendamentos: [...current.agendamentos, agendamento],
      }));
      return { ok: true };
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

    concluirEReceber(agendamentoId, metodo) {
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
      const cliente = prev.clientes.find((c) => c.id === ag.clienteId);
      const jaLancou = aberto.movimentacoes.some(
        (m) => m.agendamentoId === agendamentoId,
      );
      if (jaLancou) {
        return { ok: false, reason: "Esse atendimento já entrou no caixa." };
      }

      setState((current) => ({
        ...current,
        agendamentos: current.agendamentos.map((a) =>
          a.id === agendamentoId ? { ...a, status: "DONE" } : a,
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
                    valorCentavos: servico.precoCentavos,
                    metodo,
                    descricao: `${servico.nome} — ${cliente?.nome ?? "cliente"}`,
                    agendamentoId,
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : c,
        ),
      }));

      return { ok: true };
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
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : c,
        ),
      }));
      return { ok: true };
    },
  };

  return <ErpContext.Provider value={value}>{children}</ErpContext.Provider>;
}

export function useErp(): ErpStore {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error("useErp precisa estar dentro de ErpProvider");
  return ctx;
}
