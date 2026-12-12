export type AppointmentStatus =
  | "SCHEDULED"
  | "CONFIRMED"
  | "DONE"
  | "CANCELED"
  | "NO_SHOW";

export type CashMovementType = "IN" | "OUT";

export type PaymentMethod = "dinheiro" | "pix" | "cartao" | "outro";

export type ComissaoRegra = {
  tipo: "percent" | "fixed";
  /** Percentual inteiro/decimal (ex: 50 = 50%) ou centavos se tipo === "fixed". */
  valor: number;
};

export type Profissional = {
  id: string;
  nome: string;
  especialidade: string;
  ativo: boolean;
  cor: string;
  comissaoPadraoPct: number;
  comissoesPorServico?: Record<string, ComissaoRegra>;
};

export type Servico = {
  id: string;
  nome: string;
  descricao: string;
  duracaoMin: number;
  precoCentavos: number;
  ativo: boolean;
};

export type Cliente = {
  id: string;
  nome: string;
  telefone: string;
  aniversario: string;
  observacoes: string;
  preferencias: string;
  createdAt: string;
  /** Cliente pediu para não receber convite de retorno. */
  optOutRecuperacao?: boolean;
  /** Última vez que a barbearia chamou esse cliente de volta. */
  ultimoContatoRecuperacao?: string | null;
};

export type Agendamento = {
  id: string;
  clienteId: string;
  profissionalId: string;
  servicoId: string;
  inicio: string;
  fim: string;
  status: AppointmentStatus;
  observacoes: string;
  origem: "erp" | "site" | "whatsapp";
  createdAt: string;
  /** Snapshots gravados no momento da conclusão/recebimento. */
  valorCobradoCentavos?: number;
  comissaoCentavos?: number;
  gorjetaCentavos?: number;
  metodoPagamento?: PaymentMethod;
  acertoId?: string;
};

export type Movimentacao = {
  id: string;
  tipo: CashMovementType;
  valorCentavos: number;
  metodo: PaymentMethod;
  descricao: string;
  agendamentoId?: string;
  profissionalId?: string;
  createdAt: string;
};

export type Caixa = {
  id: string;
  abertoEm: string;
  fechadoEm: string | null;
  aberturaCentavos: number;
  observacoes: string;
  movimentacoes: Movimentacao[];
};

export type AjusteComissaoTipo = "GORJETA" | "VALE";

export type AjusteComissao = {
  id: string;
  profissionalId: string;
  tipo: AjusteComissaoTipo;
  valorCentavos: number;
  descricao: string;
  data: string;
  acertoId?: string;
};

export type AcertoComissao = {
  id: string;
  profissionalId: string;
  periodoInicio: string;
  periodoFim: string;
  qtdAtendimentos: number;
  brutoServicosCentavos: number;
  comissaoServicosCentavos: number;
  gorjetasCentavos: number;
  valesCentavos: number;
  totalLiquidoCentavos: number;
  metodoPagamento: PaymentMethod;
  observacoes: string;
  pagoEm: string;
  agendamentoIds: string[];
  ajusteIds: string[];
};

export type LancamentoTipo = "RECEITA" | "DESPESA";

export type LancamentoStatus = "PAGO" | "PENDENTE";

export type CategoriaFinanceira =
  | "servicos"
  | "produtos"
  | "planos"
  | "outros_receita"
  | "aluguel"
  | "energia_agua"
  | "internet"
  | "insumos"
  | "comissoes"
  | "salarios"
  | "marketing"
  | "manutencao"
  | "impostos"
  | "outros_despesa";

export type EsperaStatus = "ESPERANDO" | "CHAMADO" | "ENCAIXADO" | "DESISTIU";

export type Espera = {
  id: string;
  clienteId: string;
  servicoId: string;
  /** Null quando o cliente aceita qualquer barbeiro. */
  profissionalId: string | null;
  /** Dia da fila, YYYY-MM-DD. */
  dia: string;
  chegadaEm: string;
  status: EsperaStatus;
  observacoes: string;
  agendamentoId?: string;
  chamadoEm?: string | null;
};

export type LancamentoFinanceiro = {
  id: string;
  tipo: LancamentoTipo;
  categoria: CategoriaFinanceira;
  descricao: string;
  valorCentavos: number;
  vencimento: string;
  pagoEm: string | null;
  status: LancamentoStatus;
  metodo: PaymentMethod;
  recorrente: boolean;
  observacoes: string;
  createdAt: string;
};

export type ErpState = {
  profissionais: Profissional[];
  servicos: Servico[];
  clientes: Cliente[];
  agendamentos: Agendamento[];
  caixas: Caixa[];
  ajustesComissao: AjusteComissao[];
  acertosComissao: AcertoComissao[];
  lancamentosFinanceiros: LancamentoFinanceiro[];
  filaEspera: Espera[];
};

export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  SCHEDULED: "Agendado",
  CONFIRMED: "Confirmado",
  DONE: "Concluído",
  CANCELED: "Cancelado",
  NO_SHOW: "Não compareceu",
};

export const STATUS_TONE: Record<
  AppointmentStatus,
  "neutral" | "success" | "warning" | "danger" | "info"
> = {
  SCHEDULED: "info",
  CONFIRMED: "success",
  DONE: "neutral",
  CANCELED: "danger",
  NO_SHOW: "warning",
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  pix: "PIX",
  dinheiro: "Dinheiro",
  cartao: "Cartão",
  outro: "Outro",
};

export const CATEGORIA_FINANCEIRA_LABEL: Record<CategoriaFinanceira, string> = {
  servicos: "Serviços extras",
  produtos: "Venda de produtos",
  planos: "Clube / Planos",
  outros_receita: "Outras receitas",
  aluguel: "Aluguel / Ponto",
  energia_agua: "Energia e água",
  internet: "Internet / Telefone",
  insumos: "Produtos e insumos",
  comissoes: "Comissões",
  salarios: "Salários / Pró-labore",
  marketing: "Marketing / Anúncios",
  manutencao: "Manutenção / Equipamentos",
  impostos: "Impostos / Taxas",
  outros_despesa: "Outras despesas",
};

export const CATEGORIAS_RECEITA: CategoriaFinanceira[] = [
  "produtos",
  "planos",
  "servicos",
  "outros_receita",
];

export const CATEGORIAS_DESPESA: CategoriaFinanceira[] = [
  "aluguel",
  "energia_agua",
  "internet",
  "insumos",
  "comissoes",
  "salarios",
  "marketing",
  "manutencao",
  "impostos",
  "outros_despesa",
];
