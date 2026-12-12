import type {
  AcertoComissao,
  Agendamento,
  AjusteComissao,
  Espera,
  ErpState,
  LancamentoFinanceiro,
  PaymentMethod,
  Profissional,
} from "@/types/domain";
import { addMinutes, combineDateAndTime, toDateInputValue } from "@/lib/dates";
import { calcularComissaoValor } from "@/lib/commissions";

function daysAgoDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return toDateInputValue(d);
}

function dayAt(daysAgo: number, hour: number, minute = 0): string {
  const date = daysAgoDate(daysAgo);
  const time = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return combineDateAndTime(date, time).toISOString();
}

function slot(daysAgo: number, hour: number, minute: number, duracaoMin: number) {
  const inicio = dayAt(daysAgo, hour, minute);
  const fim = addMinutes(new Date(inicio), duracaoMin).toISOString();
  return { inicio, fim };
}

export function createSeedState(): ErpState {
  const now = new Date().toISOString();

  const profissionais: Profissional[] = [
    {
      id: "pro_caio",
      nome: "Caio Mendes",
      especialidade: "Fade e degradê",
      ativo: true,
      cor: "#2563eb",
      comissaoPadraoPct: 50,
      comissoesPorServico: {
        svc_combo: { tipo: "percent" as const, valor: 55 },
      },
    },
    {
      id: "pro_renan",
      nome: "Renan Alves",
      especialidade: "Barba e clássico",
      ativo: true,
      cor: "#059669",
      comissaoPadraoPct: 50,
      comissoesPorServico: {
        svc_barba: { tipo: "fixed" as const, valor: 2200 },
      },
    },
    {
      id: "pro_bia",
      nome: "Bia Costa",
      especialidade: "Corte feminino e kids",
      ativo: true,
      cor: "#d97706",
      comissaoPadraoPct: 45,
      comissoesPorServico: {},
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
    {
      id: "cli_marcos",
      nome: "Marcos Vieira",
      telefone: "11943210987",
      aniversario: "19/01",
      observacoes: "Sumiu depois do último fade.",
      preferencias: "Fade baixo, risco na lateral.",
      createdAt: now,
      optOutRecuperacao: false,
      ultimoContatoRecuperacao: null,
    },
    {
      id: "cli_andre",
      nome: "André Pires",
      telefone: "11932109876",
      aniversario: "",
      observacoes: "Já foi chamado essa semana.",
      preferencias: "Barba fechada.",
      createdAt: now,
      optOutRecuperacao: false,
      ultimoContatoRecuperacao: dayAt(2, 11, 0),
    },
    {
      id: "cli_diego",
      nome: "Diego Martins",
      telefone: "11921098765",
      aniversario: "02/09",
      observacoes: "Pediu para não mandar mensagem.",
      preferencias: "Corte social.",
      createdAt: now,
      optOutRecuperacao: true,
      ultimoContatoRecuperacao: null,
    },
    {
      id: "cli_bruno",
      nome: "Bruno Carvalho",
      telefone: "11910987654",
      aniversario: "",
      observacoes: "Já remarcou.",
      preferencias: "Corte kids no filho, o dele é social.",
      createdAt: now,
      optOutRecuperacao: false,
      ultimoContatoRecuperacao: null,
    },
    {
      id: "cli_igor",
      nome: "Igor Santos",
      telefone: "11999887766",
      aniversario: "",
      observacoes: "Chegou sem hora.",
      preferencias: "Barba baixa.",
      createdAt: now,
      optOutRecuperacao: false,
      ultimoContatoRecuperacao: null,
    },
  ];

  function makeDone(
    id: string,
    daysAgo: number,
    hour: number,
    minute: number,
    clienteId: string,
    profissionalId: string,
    servicoId: string,
    metodoPagamento: PaymentMethod,
    gorjetaCentavos = 0,
    acertoId?: string,
  ): Agendamento {
    const svc = servicos.find((s) => s.id === servicoId)!;
    const pro = profissionais.find((p) => p.id === profissionalId)!;
    const s = slot(daysAgo, hour, minute, svc.duracaoMin);
    return {
      id,
      clienteId,
      profissionalId,
      servicoId,
      ...s,
      status: "DONE",
      observacoes: "",
      origem: "erp",
      createdAt: s.inicio,
      valorCobradoCentavos: svc.precoCentavos,
      comissaoCentavos: calcularComissaoValor(pro, svc.id, svc.precoCentavos),
      gorjetaCentavos,
      metodoPagamento,
      acertoId,
    };
  }

  // Semana passada (já acertados para Caio no acerto ac_prev_1)
  const donePastSettled: Agendamento[] = [
    makeDone("ag_p1", 8, 9, 0, "cli_lucas", "pro_caio", "svc_corte", "pix", 500, "ac_prev_1"),
    makeDone("ag_p2", 8, 11, 0, "cli_thiago", "pro_caio", "svc_combo", "cartao", 1000, "ac_prev_1"),
    makeDone("ag_p3", 7, 15, 0, "cli_rafa", "pro_caio", "svc_corte", "pix", 0, "ac_prev_1"),
  ];

  // Últimos 5 dias (concluídos e pendentes de acerto)
  const doneRecentPending: Agendamento[] = [
    makeDone("ag_r1", 4, 10, 0, "cli_lucas", "pro_caio", "svc_combo", "pix", 1000),
    makeDone("ag_r2", 4, 14, 0, "cli_pedro", "pro_renan", "svc_barba", "dinheiro", 500),
    makeDone("ag_r3", 3, 11, 0, "cli_rafa", "pro_renan", "svc_combo", "cartao", 0),
    makeDone("ag_r4", 3, 16, 0, "cli_thiago", "pro_caio", "svc_corte", "pix", 0),
    makeDone("ag_r5", 2, 9, 30, "cli_lucas", "pro_bia", "svc_kids", "pix", 500),
    makeDone("ag_r6", 2, 13, 0, "cli_pedro", "pro_renan", "svc_corte", "cartao", 0),
    makeDone("ag_r7", 2, 17, 0, "cli_rafa", "pro_caio", "svc_combo", "pix", 1000),
    makeDone("ag_r8", 1, 10, 0, "cli_thiago", "pro_caio", "svc_corte", "dinheiro", 0),
    makeDone("ag_r9", 1, 15, 0, "cli_pedro", "pro_renan", "svc_barba", "pix", 0),
    makeDone("ag_r10", 1, 18, 0, "cli_lucas", "pro_bia", "svc_corte", "cartao", 0),
  ];

  // Faltas e cancelamentos recentes para os relatórios
  const others: Agendamento[] = [
    {
      id: "ag_ns1",
      clienteId: "cli_lucas",
      profissionalId: "pro_caio",
      servicoId: "svc_corte",
      ...slot(3, 18, 0, 45),
      status: "NO_SHOW",
      observacoes: "Não avisou.",
      origem: "whatsapp",
      createdAt: dayAt(4, 12, 0),
    },
    {
      id: "ag_can1",
      clienteId: "cli_pedro",
      profissionalId: "pro_bia",
      servicoId: "svc_kids",
      ...slot(2, 11, 0, 40),
      status: "CANCELED",
      observacoes: "Remarcou pra semana que vem.",
      origem: "site",
      createdAt: dayAt(3, 9, 0),
    },
  ];

  // Agenda de hoje
  const todayList: Agendamento[] = [
    makeDone("ag_h0", 0, 8, 30, "cli_rafa", "pro_caio", "svc_corte", "pix", 500),
    {
      id: "ag_1",
      clienteId: "cli_lucas",
      profissionalId: "pro_caio",
      servicoId: "svc_corte",
      ...slot(0, 9, 30, 45),
      status: "CONFIRMED",
      observacoes: "",
      origem: "whatsapp",
      createdAt: now,
    },
    {
      id: "ag_2",
      clienteId: "cli_rafa",
      profissionalId: "pro_renan",
      servicoId: "svc_combo",
      ...slot(0, 10, 0, 70),
      status: "SCHEDULED",
      observacoes: "Quer ver referência no celular.",
      origem: "site",
      createdAt: now,
    },
    {
      id: "ag_3",
      clienteId: "cli_pedro",
      profissionalId: "pro_renan",
      servicoId: "svc_barba",
      ...slot(0, 11, 30, 30),
      status: "SCHEDULED",
      observacoes: "",
      origem: "erp",
      createdAt: now,
    },
    {
      id: "ag_4",
      clienteId: "cli_thiago",
      profissionalId: "pro_caio",
      servicoId: "svc_corte",
      ...slot(0, 14, 0, 45),
      status: "SCHEDULED",
      observacoes: "Confirmar horário às 13h.",
      origem: "erp",
      createdAt: now,
    },
    {
      id: "ag_5",
      clienteId: "cli_lucas",
      profissionalId: "pro_bia",
      servicoId: "svc_kids",
      ...slot(0, 15, 30, 40),
      status: "CONFIRMED",
      observacoes: "Trazer o sobrinho.",
      origem: "whatsapp",
      createdAt: now,
    },
  ];

  const ausentes: Agendamento[] = [
    makeDone("ag_aus_1", 48, 16, 0, "cli_marcos", "pro_caio", "svc_corte", "pix"),
    makeDone("ag_aus_2", 75, 11, 0, "cli_andre", "pro_renan", "svc_barba", "dinheiro"),
    makeDone("ag_aus_3", 110, 18, 0, "cli_diego", "pro_caio", "svc_combo", "cartao"),
    makeDone("ag_aus_4", 40, 10, 0, "cli_bruno", "pro_bia", "svc_kids", "pix"),
    {
      id: "ag_aus_5",
      clienteId: "cli_bruno",
      profissionalId: "pro_caio",
      servicoId: "svc_corte",
      ...slot(-1, 17, 0, 45),
      status: "SCHEDULED",
      observacoes: "Voltou a marcar.",
      origem: "whatsapp",
      createdAt: now,
    },
  ];

  const agendamentos = [
    ...donePastSettled,
    ...doneRecentPending,
    ...others,
    ...todayList,
    ...ausentes,
  ];

  const ajustesComissao: AjusteComissao[] = [
    {
      id: "aj_1",
      profissionalId: "pro_caio",
      tipo: "VALE",
      valorCentavos: 5000,
      descricao: "Adiantamento semanal",
      data: dayAt(2, 12, 0),
    },
    {
      id: "aj_2",
      profissionalId: "pro_renan",
      tipo: "GORJETA",
      valorCentavos: 1500,
      descricao: "Gorjeta em dinheiro no balcão",
      data: dayAt(1, 17, 30),
    },
  ];

  const acertosComissao: AcertoComissao[] = [
    {
      id: "ac_prev_1",
      profissionalId: "pro_caio",
      periodoInicio: daysAgoDate(10),
      periodoFim: daysAgoDate(6),
      qtdAtendimentos: 3,
      brutoServicosCentavos: 21500,
      comissaoServicosCentavos: 11225,
      gorjetasCentavos: 1500,
      valesCentavos: 0,
      totalLiquidoCentavos: 12725,
      metodoPagamento: "pix",
      observacoes: "Fechamento semana anterior",
      pagoEm: dayAt(6, 19, 0),
      agendamentoIds: ["ag_p1", "ag_p2", "ag_p3"],
      ajusteIds: [],
    },
  ];

  const caixas = [
    {
      id: "cx_hoje",
      abertoEm: dayAt(0, 8, 15),
      fechadoEm: null,
      aberturaCentavos: 15000,
      observacoes: "Troco do dia",
      movimentacoes: [
        {
          id: "mov_1",
          tipo: "IN" as const,
          valorCentavos: 6500,
          metodo: "pix" as const,
          descricao: "Corte masculino — Rafael Souza (+ R$ 5,00 gorjeta)",
          agendamentoId: "ag_h0",
          profissionalId: "pro_caio",
          createdAt: dayAt(0, 9, 15),
        },
      ],
    },
  ];

  const lancamentosFinanceiros: LancamentoFinanceiro[] = [
    {
      id: "fin_1",
      tipo: "DESPESA",
      categoria: "aluguel",
      descricao: "Aluguel do salão — Unidade Centro",
      valorCentavos: 220000,
      vencimento: daysAgoDate(5),
      pagoEm: daysAgoDate(5),
      status: "PAGO",
      metodo: "pix",
      recorrente: true,
      observacoes: "Vence todo dia 5",
      createdAt: dayAt(10, 9, 0),
    },
    {
      id: "fin_2",
      tipo: "DESPESA",
      categoria: "energia_agua",
      descricao: "Conta de energia elétrica",
      valorCentavos: 34500,
      vencimento: daysAgoDate(-3),
      pagoEm: null,
      status: "PENDENTE",
      metodo: "pix",
      recorrente: true,
      observacoes: "Ar-condicionado + secadores",
      createdAt: dayAt(6, 10, 0),
    },
    {
      id: "fin_3",
      tipo: "DESPESA",
      categoria: "energia_agua",
      descricao: "Conta de água",
      valorCentavos: 11800,
      vencimento: daysAgoDate(2),
      pagoEm: null,
      status: "PENDENTE",
      metodo: "pix",
      recorrente: true,
      observacoes: "Conferir boleto no e-mail",
      createdAt: dayAt(8, 10, 0),
    },
    {
      id: "fin_4",
      tipo: "DESPESA",
      categoria: "internet",
      descricao: "Internet fibra + Wi-Fi clientes",
      valorCentavos: 12990,
      vencimento: daysAgoDate(4),
      pagoEm: daysAgoDate(4),
      status: "PAGO",
      metodo: "cartao",
      recorrente: true,
      observacoes: "",
      createdAt: dayAt(9, 11, 0),
    },
    {
      id: "fin_5",
      tipo: "DESPESA",
      categoria: "insumos",
      descricao: "Reposição de lâminas, gel e pomadas",
      valorCentavos: 48000,
      vencimento: daysAgoDate(3),
      pagoEm: daysAgoDate(3),
      status: "PAGO",
      metodo: "pix",
      recorrente: false,
      observacoes: "Distribuidora Barber Supply",
      createdAt: dayAt(3, 14, 0),
    },
    {
      id: "fin_6",
      tipo: "DESPESA",
      categoria: "marketing",
      descricao: "Impulsionamento Instagram (região)",
      valorCentavos: 15000,
      vencimento: daysAgoDate(1),
      pagoEm: daysAgoDate(1),
      status: "PAGO",
      metodo: "cartao",
      recorrente: true,
      observacoes: "Campanha de corte + barba",
      createdAt: dayAt(2, 16, 0),
    },
    {
      id: "fin_7",
      tipo: "DESPESA",
      categoria: "manutencao",
      descricao: "Afiação de tesouras e revisão de máquinas",
      valorCentavos: 18000,
      vencimento: daysAgoDate(-5),
      pagoEm: null,
      status: "PENDENTE",
      metodo: "dinheiro",
      recorrente: false,
      observacoes: "",
      createdAt: dayAt(1, 10, 0),
    },
    {
      id: "fin_8",
      tipo: "RECEITA",
      categoria: "produtos",
      descricao: "Venda de pomadas e óleos no balcão",
      valorCentavos: 42000,
      vencimento: daysAgoDate(2),
      pagoEm: daysAgoDate(2),
      status: "PAGO",
      metodo: "pix",
      recorrente: false,
      observacoes: "6 unidades vendidas na semana",
      createdAt: dayAt(2, 18, 0),
    },
    {
      id: "fin_9",
      tipo: "RECEITA",
      categoria: "planos",
      descricao: "Assinaturas Clube Mensal (8 clientes)",
      valorCentavos: 119200,
      vencimento: daysAgoDate(5),
      pagoEm: daysAgoDate(5),
      status: "PAGO",
      metodo: "cartao",
      recorrente: true,
      observacoes: "R$ 149,00/mês por assinante",
      createdAt: dayAt(5, 9, 0),
    },
    {
      id: "fin_10",
      tipo: "RECEITA",
      categoria: "produtos",
      descricao: "Encomenda kits barba (empresa parceira)",
      valorCentavos: 35000,
      vencimento: daysAgoDate(-4),
      pagoEm: null,
      status: "PENDENTE",
      metodo: "pix",
      recorrente: false,
      observacoes: "Receber na entrega",
      createdAt: dayAt(1, 15, 0),
    },
  ];

  const agoraMs = Date.now();
  const filaEspera: Espera[] = [
    {
      id: "esp_1",
      clienteId: "cli_pedro",
      servicoId: "svc_corte",
      profissionalId: "pro_caio",
      dia: toDateInputValue(new Date()),
      chegadaEm: new Date(agoraMs - 28 * 60_000).toISOString(),
      status: "ESPERANDO",
      observacoes: "Chegou sem hora e quer o Caio.",
      chamadoEm: null,
    },
    {
      id: "esp_2",
      clienteId: "cli_igor",
      servicoId: "svc_barba",
      profissionalId: null,
      dia: toDateInputValue(new Date()),
      chegadaEm: new Date(agoraMs - 11 * 60_000).toISOString(),
      status: "ESPERANDO",
      observacoes: "Aceita qualquer barbeiro.",
      chamadoEm: null,
    },
    {
      id: "esp_3",
      clienteId: "cli_thiago",
      servicoId: "svc_combo",
      profissionalId: "pro_renan",
      dia: toDateInputValue(new Date()),
      chegadaEm: new Date(agoraMs - 80 * 60_000).toISOString(),
      status: "DESISTIU",
      observacoes: "Não quis esperar.",
      chamadoEm: null,
    },
  ];

  return {
    profissionais,
    servicos,
    clientes,
    agendamentos,
    caixas,
    ajustesComissao,
    acertosComissao,
    lancamentosFinanceiros,
    filaEspera,
  };
}
