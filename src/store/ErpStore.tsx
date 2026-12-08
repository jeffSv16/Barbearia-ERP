import {
  createContext,
  useContext,
  useEffect,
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

type ErpStore = {
  state: ErpState;
  resetDemo: () => void;
  upsertProfissional: (data: Omit<Profissional, "id"> & { id?: string }) => void;
  upsertServico: (data: Omit<Servico, "id"> & { id?: string }) => void;
  upsertCliente: (data: Omit<Cliente, "id" | "createdAt"> & { id?: string }) => void;
  createAgendamento: (input: {
    clienteId: string;
    profissionalId: string;
    servicoId: string;
    inicio: string;
    observacoes?: string;
    origem?: Agendamento["origem"];
  }) => void;
  updateAgendamentoStatus: (id: string, status: AppointmentStatus) => void;
  concluirEReceber: (
    agendamentoId: string,
    metodo: Movimentacao["metodo"],
  ) => { ok: true } | { ok: false; reason: string };
  abrirCaixa: (aberturaCentavos: number, observacoes?: string) => void;
  fecharCaixa: () => void;
  addMovimentacao: (
    input: Omit<Movimentacao, "id" | "createdAt">,
  ) => { ok: true } | { ok: false; reason: string };
  caixaAberto: Caixa | null;
};

const ErpContext = createContext<ErpStore | null>(null);

function loadState(): ErpState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    return JSON.parse(raw) as ErpState;
  } catch {
    return createSeedState();
  }
}

export function ErpProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ErpState>(() => loadState());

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
      setState((prev) => {
        if (data.id) {
          return {
            ...prev,
            profissionais: prev.profissionais.map((p) =>
              p.id === data.id ? { ...p, ...data, id: data.id } : p,
            ),
          };
        }
        return {
          ...prev,
          profissionais: [
            ...prev.profissionais,
            {
              id: createId("pro"),
              nome: data.nome,
              especialidade: data.especialidade,
              ativo: data.ativo,
              cor: data.cor,
            },
          ],
        };
      });
    },

    upsertServico(data) {
      setState((prev) => {
        if (data.id) {
          return {
            ...prev,
            servicos: prev.servicos.map((s) =>
              s.id === data.id ? { ...s, ...data, id: data.id } : s,
            ),
          };
        }
        return {
          ...prev,
          servicos: [
            ...prev.servicos,
            {
              id: createId("svc"),
              nome: data.nome,
              descricao: data.descricao,
              duracaoMin: data.duracaoMin,
              precoCentavos: data.precoCentavos,
              ativo: data.ativo,
            },
          ],
        };
      });
    },

    upsertCliente(data) {
      setState((prev) => {
        if (data.id) {
          return {
            ...prev,
            clientes: prev.clientes.map((c) =>
              c.id === data.id
                ? {
                    ...c,
                    nome: data.nome,
                    telefone: data.telefone,
                    aniversario: data.aniversario,
                    observacoes: data.observacoes,
                    preferencias: data.preferencias,
                  }
                : c,
            ),
          };
        }
        return {
          ...prev,
          clientes: [
            ...prev.clientes,
            {
              id: createId("cli"),
              nome: data.nome,
              telefone: data.telefone,
              aniversario: data.aniversario,
              observacoes: data.observacoes,
              preferencias: data.preferencias,
              createdAt: new Date().toISOString(),
            },
          ],
        };
      });
    },

    createAgendamento(input) {
      setState((prev) => {
        const servico = prev.servicos.find((s) => s.id === input.servicoId);
        const duracao = servico?.duracaoMin ?? 45;
        const inicio = new Date(input.inicio);
        const fim = addMinutes(inicio, duracao);
        const agendamento: Agendamento = {
          id: createId("ag"),
          clienteId: input.clienteId,
          profissionalId: input.profissionalId,
          servicoId: input.servicoId,
          inicio: inicio.toISOString(),
          fim: fim.toISOString(),
          status: "SCHEDULED",
          observacoes: input.observacoes ?? "",
          origem: input.origem ?? "erp",
          createdAt: new Date().toISOString(),
        };
        return { ...prev, agendamentos: [...prev.agendamentos, agendamento] };
      });
    },

    updateAgendamentoStatus(id, status) {
      setState((prev) => ({
        ...prev,
        agendamentos: prev.agendamentos.map((a) =>
          a.id === id ? { ...a, status } : a,
        ),
      }));
    },

    concluirEReceber(agendamentoId, metodo) {
      const aberto = state.caixas.find((c) => !c.fechadoEm);
      if (!aberto) return { ok: false, reason: "Abra o caixa antes de receber." };

      const ag = state.agendamentos.find((a) => a.id === agendamentoId);
      if (!ag) return { ok: false, reason: "Agendamento não encontrado." };
      const servico = state.servicos.find((s) => s.id === ag.servicoId);
      if (!servico) return { ok: false, reason: "Serviço não encontrado." };
      const cliente = state.clientes.find((c) => c.id === ag.clienteId);

      setState((prev) => ({
        ...prev,
        agendamentos: prev.agendamentos.map((a) =>
          a.id === agendamentoId ? { ...a, status: "DONE" } : a,
        ),
        caixas: prev.caixas.map((c) =>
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
      setState((prev) => {
        if (prev.caixas.some((c) => !c.fechadoEm)) return prev;
        const caixa: Caixa = {
          id: createId("cx"),
          abertoEm: new Date().toISOString(),
          fechadoEm: null,
          aberturaCentavos,
          observacoes,
          movimentacoes: [],
        };
        return { ...prev, caixas: [caixa, ...prev.caixas] };
      });
    },

    fecharCaixa() {
      setState((prev) => ({
        ...prev,
        caixas: prev.caixas.map((c) =>
          !c.fechadoEm ? { ...c, fechadoEm: new Date().toISOString() } : c,
        ),
      }));
    },

    addMovimentacao(input) {
      const aberto = state.caixas.find((c) => !c.fechadoEm);
      if (!aberto) return { ok: false, reason: "Nenhum caixa aberto." };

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
                    ...input,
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
