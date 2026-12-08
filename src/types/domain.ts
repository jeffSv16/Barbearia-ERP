export type AppointmentStatus =
  | "SCHEDULED"
  | "CONFIRMED"
  | "DONE"
  | "CANCELED"
  | "NO_SHOW";

export type CashMovementType = "IN" | "OUT";

export type Profissional = {
  id: string;
  nome: string;
  especialidade: string;
  ativo: boolean;
  cor: string;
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
};

export type Movimentacao = {
  id: string;
  tipo: CashMovementType;
  valorCentavos: number;
  metodo: "dinheiro" | "pix" | "cartao" | "outro";
  descricao: string;
  agendamentoId?: string;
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

export type ErpState = {
  profissionais: Profissional[];
  servicos: Servico[];
  clientes: Cliente[];
  agendamentos: Agendamento[];
  caixas: Caixa[];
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
