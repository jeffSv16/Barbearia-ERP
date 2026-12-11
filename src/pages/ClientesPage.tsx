import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { MessageCircle, Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Table, Td, Tr } from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import { Field, TextArea, TextInput } from "@/components/ui/Field";
import { useErp } from "@/store/ErpStore";
import { useToast } from "@/components/ui/Toast";
import { openWhatsApp } from "@/lib/whatsapp";
import { formatDateTime } from "@/lib/dates";
import { STATUS_LABEL } from "@/types/domain";
import type { Cliente } from "@/types/domain";

const emptyForm = {
  id: undefined as string | undefined,
  nome: "",
  telefone: "",
  aniversario: "",
  preferencias: "",
  observacoes: "",
};

export function ClientesPage() {
  const { state, upsertCliente } = useErp();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [selected, setSelected] = useState<Cliente | null>(null);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return state.clientes;
    return state.clientes.filter(
      (c) =>
        c.nome.toLowerCase().includes(term) ||
        c.telefone.includes(term) ||
        c.preferencias.toLowerCase().includes(term),
    );
  }, [state.clientes, q]);

  function openCreate() {
    setForm(emptyForm);
    setOpen(true);
  }

  function openEdit(c: Cliente) {
    setForm({
      id: c.id,
      nome: c.nome,
      telefone: c.telefone,
      aniversario: c.aniversario,
      preferencias: c.preferencias,
      observacoes: c.observacoes,
    });
    setOpen(true);
  }

  function save() {
    setFormError("");
    const result = upsertCliente({
      id: form.id,
      nome: form.nome,
      telefone: form.telefone,
      aniversario: form.aniversario,
      preferencias: form.preferencias,
      observacoes: form.observacoes,
    });
    if (!result.ok) {
      setFormError(result.reason);
      return;
    }
    toast.success(form.id ? "Cliente atualizado." : "Cliente cadastrado.");
    setOpen(false);
  }

  const historico = selected
    ? state.agendamentos
        .filter((a) => a.clienteId === selected.id)
        .sort((a, b) => +new Date(b.inicio) - +new Date(a.inicio))
    : [];

  return (
    <div>
      <PageHeader
        title="Clientes"
        description="Ficha viva: telefone, preferência de corte e o que o barbeiro precisa lembrar."
        actions={
          <>
            <Link to="/recuperacao">
              <Button type="button" variant="secondary">
                Quem sumiu
              </Button>
            </Link>
            <Button type="button" onClick={openCreate}>
              <Plus size={16} />
              Novo cliente
            </Button>
          </>
        }
      />

      <div className="mb-4 flex max-w-md items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3">
        <Search size={16} className="text-[var(--text-soft)]" />
        <input
          className="h-10 w-full bg-transparent text-sm outline-none"
          placeholder="Buscar por nome, telefone ou preferência"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card title={`Lista (${filtered.length})`}>
          <Table headers={["Cliente", "Telefone", "Preferência", ""]}>
            {filtered.map((c) => (
              <Tr key={c.id}>
                <Td>
                  <button
                    type="button"
                    className="text-left font-medium hover:underline"
                    onClick={() => setSelected(c)}
                  >
                    {c.nome}
                  </button>
                </Td>
                <Td className="text-[var(--text-muted)]">{c.telefone}</Td>
                <Td className="max-w-[220px] truncate text-[var(--text-muted)]">
                  {c.preferencias || "—"}
                </Td>
                <Td>
                  <div className="flex justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      className="!h-8 !px-2"
                      onClick={() =>
                        openWhatsApp(
                          c.telefone,
                          `Oi ${c.nome.split(" ")[0]}! Aqui é da barbearia.`,
                        )
                      }
                    >
                      <MessageCircle size={15} />
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      className="!h-8"
                      onClick={() => openEdit(c)}
                    >
                      Editar
                    </Button>
                  </div>
                </Td>
              </Tr>
            ))}
            {filtered.length === 0 && (
              <Tr>
                <Td colSpan={4} className="!py-8 text-center text-[var(--text-muted)]">
                  Nenhum cliente encontrado.
                </Td>
              </Tr>
            )}
          </Table>
        </Card>

        <Card
          title={selected ? selected.nome : "Ficha do cliente"}
          description={
            selected
              ? "Histórico e anotações pra próxima cadeira."
              : "Selecione alguém na lista."
          }
          actions={
            selected ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  openWhatsApp(
                    selected.telefone,
                    `Oi ${selected.nome.split(" ")[0]}!`,
                  )
                }
              >
                <MessageCircle size={15} />
                Chamar
              </Button>
            ) : undefined
          }
        >
          {!selected && (
            <p className="text-sm text-[var(--text-muted)]">
              Clique no nome pra abrir a ficha.
            </p>
          )}
          {selected && (
            <div className="grid gap-4 text-sm">
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Preferência de corte
                </p>
                <p className="mt-1">{selected.preferencias || "Sem preferência salva."}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Observações
                </p>
                <p className="mt-1">{selected.observacoes || "—"}</p>
              </div>
              <div>
                <p className="mb-2 text-xs font-medium text-[var(--text-muted)]">
                  Últimos atendimentos
                </p>
                <ul className="grid gap-2">
                  {historico.slice(0, 6).map((a) => {
                    const servico = state.servicos.find((s) => s.id === a.servicoId);
                    const pro = state.profissionais.find(
                      (p) => p.id === a.profissionalId,
                    );
                    return (
                      <li
                        key={a.id}
                        className="rounded-md border border-[var(--border)] px-3 py-2"
                      >
                        <p className="font-medium">
                          {servico?.nome} · {pro?.nome}
                        </p>
                        <p className="text-xs text-[var(--text-muted)]">
                          {formatDateTime(a.inicio)} · {STATUS_LABEL[a.status]}
                        </p>
                      </li>
                    );
                  })}
                  {historico.length === 0 && (
                    <li className="text-[var(--text-muted)]">Ainda sem histórico.</li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={form.id ? "Editar cliente" : "Novo cliente"}
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={save}>
              Salvar
            </Button>
          </>
        }
      >
        <div className="grid gap-3">
          <Field label="Nome">
            <TextInput
              value={form.nome}
              onChange={(e) => setForm({ ...form, nome: e.target.value })}
            />
          </Field>
          <Field label="WhatsApp" hint="Só números, com DDD.">
            <TextInput
              value={form.telefone}
              onChange={(e) => setForm({ ...form, telefone: e.target.value })}
              placeholder="11999999999"
            />
          </Field>
          <Field label="Aniversário">
            <TextInput
              value={form.aniversario}
              onChange={(e) => setForm({ ...form, aniversario: e.target.value })}
              placeholder="dd/mm"
            />
          </Field>
          <Field label="Preferência de corte">
            <TextArea
              value={form.preferencias}
              onChange={(e) => setForm({ ...form, preferencias: e.target.value })}
              placeholder="Ex.: fade médio, sem navalha na nuca"
            />
          </Field>
          <Field label="Observações internas">
            <TextArea
              value={form.observacoes}
              onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
            />
          </Field>
          {formError && <p className="text-sm text-[var(--danger)]">{formError}</p>}
        </div>
      </Modal>
    </div>
  );
}
