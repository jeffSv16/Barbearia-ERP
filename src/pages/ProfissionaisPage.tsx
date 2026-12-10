import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { Field, TextInput } from "@/components/ui/Field";
import { useErp } from "@/store/ErpStore";
import { useToast } from "@/components/ui/Toast";
import { sameDay, toDateInputValue } from "@/lib/dates";
import { formatBRL } from "@/lib/money";

const COLORS = ["#2563eb", "#059669", "#d97706", "#dc2626", "#7c3aed", "#0891b2"];

export function ProfissionaisPage() {
  const { state, upsertProfissional } = useErp();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    id: undefined as string | undefined,
    nome: "",
    especialidade: "",
    cor: COLORS[0],
    ativo: true,
    comissaoPadraoPct: "50",
  });

  const hoje = toDateInputValue(new Date());

  function openCreate() {
    setForm({
      id: undefined,
      nome: "",
      especialidade: "",
      cor: COLORS[state.profissionais.length % COLORS.length],
      ativo: true,
      comissaoPadraoPct: "50",
    });
    setOpen(true);
  }

  function save() {
    setFormError("");
    const result = upsertProfissional({
      id: form.id,
      nome: form.nome,
      especialidade: form.especialidade,
      cor: form.cor,
      ativo: form.ativo,
      comissaoPadraoPct: Number.parseFloat(form.comissaoPadraoPct) || 50,
    });
    if (!result.ok) {
      setFormError(result.reason);
      return;
    }
    toast.success(form.id ? "Profissional atualizado." : "Profissional adicionado.");
    setOpen(false);
  }

  return (
    <div>
      <PageHeader
        title="Profissionais"
        description="Quem está na cadeira hoje, com a cor da agenda e o ritmo do dia."
        actions={
          <Button type="button" onClick={openCreate}>
            <Plus size={16} />
            Adicionar
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {state.profissionais.map((p) => {
          const doDia = state.agendamentos.filter(
            (a) =>
              a.profissionalId === p.id &&
              sameDay(a.inicio, hoje) &&
              a.status !== "CANCELED",
          );
          const feitos = doDia.filter((a) => a.status === "DONE");
          const faturado = feitos.reduce((acc, a) => {
            const s = state.servicos.find((x) => x.id === a.servicoId);
            return acc + (s?.precoCentavos ?? 0);
          }, 0);

          return (
            <article
              key={p.id}
              className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]"
            >
              <div className="h-1.5" style={{ background: p.cor }} />
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{p.nome}</h3>
                    <p className="text-sm text-[var(--text-muted)]">
                      {p.especialidade || "Sem especialidade"} · Comissão{" "}
                      {p.comissaoPadraoPct}%
                    </p>
                  </div>
                  <Badge tone={p.ativo ? "success" : "neutral"}>
                    {p.ativo ? "Ativo" : "Pausado"}
                  </Badge>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-md bg-[var(--surface-2)] px-2 py-2">
                    <p className="text-lg font-semibold">{doDia.length}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">hoje</p>
                  </div>
                  <div className="rounded-md bg-[var(--surface-2)] px-2 py-2">
                    <p className="text-lg font-semibold">{feitos.length}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">feitos</p>
                  </div>
                  <div className="rounded-md bg-[var(--surface-2)] px-2 py-2">
                    <p className="text-sm font-semibold leading-7">
                      {formatBRL(faturado)}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">recebido</p>
                  </div>
                </div>

                <div className="mt-4 flex gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setForm({
                        id: p.id,
                        nome: p.nome,
                        especialidade: p.especialidade,
                        cor: p.cor,
                        ativo: p.ativo,
                        comissaoPadraoPct: String(p.comissaoPadraoPct ?? 50),
                      });
                      setOpen(true);
                    }}
                  >
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      const result = upsertProfissional({ ...p, ativo: !p.ativo });
                      if (result.ok) {
                        toast.success(p.ativo ? "Profissional pausado." : "Profissional ativo.");
                      }
                    }}
                  >
                    {p.ativo ? "Pausar" : "Ativar"}
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={form.id ? "Editar profissional" : "Novo profissional"}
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
          <Field label="Especialidade">
            <TextInput
              value={form.especialidade}
              onChange={(e) =>
                setForm({ ...form, especialidade: e.target.value })
              }
              placeholder="Fade, barba, kids..."
            />
          </Field>
          <Field label="Comissão padrão (%)">
            <TextInput
              type="number"
              min={0}
              max={100}
              value={form.comissaoPadraoPct}
              onChange={(e) =>
                setForm({ ...form, comissaoPadraoPct: e.target.value })
              }
            />
          </Field>
          <Field label="Cor na agenda">
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`h-8 w-8 rounded-full border-2 ${
                    form.cor === c ? "border-[var(--text)]" : "border-transparent"
                  }`}
                  style={{ background: c }}
                  onClick={() => setForm({ ...form, cor: c })}
                />
              ))}
            </div>
          </Field>
          {formError && <p className="text-sm text-[var(--danger)]">{formError}</p>}
        </div>
      </Modal>
    </div>
  );
}
