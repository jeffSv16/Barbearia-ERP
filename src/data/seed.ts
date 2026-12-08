import type { ErpState } from "@/types/domain";
import { addMinutes, combineDateAndTime, toDateInputValue } from "@/lib/dates";

function todayAt(hour: number, minute = 0): string {
  const date = toDateInputValue(new Date());
  const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return combineDateAndTime(date, time).toISOString();
}

function slot(hour: number, minute: number, duracaoMin: number) {
  const inicio = todayAt(hour, minute);
  const fim = addMinutes(new Date(inicio), duracaoMin).toISOString();
  return { inicio, fim };
}

export function createSeedState(): ErpState {
  const now = new Date().toISOString();
  const profissionais = [
    {
      id: "pro_caio",
      nome: "Caio Mendes",
      especialidade: "Fade e degradê",
      ativo: true,
      cor: "#2563eb",
    },
    {
      id: "pro_renan",
      nome: "Renan Alves",
      especialidade: "Barba e clássico",
      ativo: true,
      cor: "#059669",
    },
    {
      id: "pro_bia",
      nome: "Bia Costa",
      especialidade: "Corte feminino e kids",
      ativo: true,
      cor: "#d97706",
    },
  ];

  const servicos = [
    {
      id: "svc_corte",
      nome: "Corte masculino",
      descricao: "Máquina + tesoura, finalização com produto.",
      duracaoMin: 45,
      precoCentavos: 6000,
      ativo: true,
    },
    {
      id: "svc_barba",
      nome: "Barba",
      descricao: "Aparar, desenhar e hidratar.",
      duracaoMin: 30,
      precoCentavos: 4000,
      ativo: true,
    },
    {
      id: "svc_combo",
      nome: "Corte + barba",
      descricao: "Pacote completo do dia.",
      duracaoMin: 70,
      precoCentavos: 9500,
      ativo: true,
    },
    {
      id: "svc_kids",
      nome: "Corte kids",
      descricao: "Até 12 anos, com paciência e capricho.",
      duracaoMin: 40,
      precoCentavos: 5000,
      ativo: true,
    },
  ];

  const clientes = [
    {
      id: "cli_lucas",
      nome: "Lucas Ferreira",
      telefone: "11987654321",
      aniversario: "12/03",
      observacoes: "Chega sempre 5 min atrasado.",
      preferencias: "Degradê médio, sem navalha na nuca.",
      createdAt: now,
    },
    {
      id: "cli_pedro",
      nome: "Pedro Nogueira",
      telefone: "11976543210",
      aniversario: "28/07",
      observacoes: "",
      preferencias: "Barba alinhada, gosta de conversar pouco.",
      createdAt: now,
    },
    {
      id: "cli_rafa",
      nome: "Rafael Souza",
      telefone: "11965432109",
      aniversario: "",
      observacoes: "Cliente VIP — indica muita gente.",
      preferencias: "Corte social, produto mate.",
      createdAt: now,
    },
    {
      id: "cli_thiago",
      nome: "Thiago Lima",
      telefone: "11954321098",
      aniversario: "04/11",
      observacoes: "Prefere Caio.",
      preferencias: "Fade alto, top texturizado.",
      createdAt: now,
    },
  ];

  const s1 = slot(9, 0, 45);
  const s2 = slot(10, 0, 70);
  const s3 = slot(11, 30, 30);
  const s4 = slot(14, 0, 45);
  const s5 = slot(15, 30, 40);

  const agendamentos = [
    {
      id: "ag_1",
      clienteId: "cli_lucas",
      profissionalId: "pro_caio",
      servicoId: "svc_corte",
      ...s1,
      status: "CONFIRMED" as const,
      observacoes: "",
      origem: "whatsapp" as const,
      createdAt: now,
    },
    {
      id: "ag_2",
      clienteId: "cli_rafa",
      profissionalId: "pro_renan",
      servicoId: "svc_combo",
      ...s2,
      status: "SCHEDULED" as const,
      observacoes: "Quer ver referência no celular.",
      origem: "site" as const,
      createdAt: now,
    },
    {
      id: "ag_3",
      clienteId: "cli_pedro",
      profissionalId: "pro_renan",
      servicoId: "svc_barba",
      ...s3,
      status: "SCHEDULED" as const,
      observacoes: "",
      origem: "erp" as const,
      createdAt: now,
    },
    {
      id: "ag_4",
      clienteId: "cli_thiago",
      profissionalId: "pro_caio",
      servicoId: "svc_corte",
      ...s4,
      status: "SCHEDULED" as const,
      observacoes: "Confirmar horário às 13h.",
      origem: "erp" as const,
      createdAt: now,
    },
    {
      id: "ag_5",
      clienteId: "cli_lucas",
      profissionalId: "pro_bia",
      servicoId: "svc_kids",
      ...s5,
      status: "CONFIRMED" as const,
      observacoes: "Trazer o sobrinho.",
      origem: "whatsapp" as const,
      createdAt: now,
    },
  ];

  const caixas = [
    {
      id: "cx_hoje",
      abertoEm: todayAt(8, 30),
      fechadoEm: null,
      aberturaCentavos: 15000,
      observacoes: "Troco do dia",
      movimentacoes: [
        {
          id: "mov_1",
          tipo: "IN" as const,
          valorCentavos: 6000,
          metodo: "pix" as const,
          descricao: "Corte — cliente avulso (manhã)",
          createdAt: todayAt(8, 55),
        },
      ],
    },
  ];

  return { profissionais, servicos, clientes, agendamentos, caixas };
}
