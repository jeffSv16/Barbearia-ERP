import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, Td, Tr } from "@/components/ui/Table";
import { Modal } from "@/components/ui/Modal";
import { Field, TextArea, TextInput } from "@/components/ui/Field";
import { useErp } from "@/store/ErpStore";
import { useToast } from "@/components/ui/Toast";
import { formatBRL, parseBRLToCentavos } from "@/lib/money";

export function ServicosPage() {
  const { state, upsertServico } = useErp();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    id: undefined as string | undefined,
    nome: "",
    descricao: "",
    duracaoMin: "45",
    preco: "60,00",
    ativo: true,
  });

  function openCreate() {
    setForm({
      id: undefined,
      nome: "",
      descricao: "",
      duracaoMin: "45",
      preco: "60,00",
      ativo: true,
    });
    setOpen(true);
  }

  function save() {
    setFormError("");
    const result = upsertServico({
      id: form.id,
      nome: form.nome,
      descricao: form.descricao,
      duracaoMin: Number.parseInt(form.duracaoMin, 10) || 0,
      precoCentavos: parseBRLToCentavos(form.preco),
      ativo: form.ativo,
    });
    if (!result.ok) {
      setFormError(result.reason);
      return;
    }
    toast.success(form.id ? "Serviço atualizado." : "Serviço criado.");
    setOpen(false);
  }

  return (
    <div>
      <PageHeader
        title="Serviços"
        description="Catálogo que manda na duração da agenda e no valor do caixa."
        actions={
          <Button type="button" onClick={openCreate}>
            <Plus size={16} />
            Novo serviço
          </Button>
        }
      />

      <Card>
        <Table headers={["Serviço", "Duração", "Preço", "Status", ""]}>
          {state.servicos.map((s) => (
            <Tr key={s.id}>
              <Td>
                <p className="font-medium">{s.nome}</p>
                <p className="text-xs text-[var(--text-muted)]">{s.descricao}</p>
              </Td>
              <Td>{s.duracaoMin} min</Td>
              <Td>{formatBRL(s.precoCentavos)}</Td>
              <Td>
                <Badge tone={s.ativo ? "success" : "neutral"}>
                  {s.ativo ? "Ativo" : "Pausado"}
                </Badge>
              </Td>
              <Td>
                <div className="flex justify-end gap-1">
                  <Button
                    type="button"
                    variant="secondary"
                    className="!h-8"
                    onClick={() => {
                      setForm({
                        id: s.id,
                        nome: s.nome,
                        descricao: s.descricao,
                        duracaoMin: String(s.duracaoMin),
                        preco: (s.precoCentavos / 100).toFixed(2).replace(".", ","),
                        ativo: s.ativo,
                      });
                      setOpen(true);
                    }}
                  >
                    Editar
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="!h-8"
                    onClick={() => {
                      const result = upsertServico({ ...s, ativo: !s.ativo });
                      if (result.ok) {
                        toast.success(s.ativo ? "Serviço pausado." : "Serviço ativo.");
                      }
                    }}
                  >
                    {s.ativo ? "Pausar" : "Ativar"}
                  </Button>
                </div>
              </Td>
            </Tr>
          ))}
        </Table>
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={form.id ? "Editar serviço" : "Novo serviço"}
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
          <Field label="Descrição">
            <TextArea
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Duração (min)">
              <TextInput
                type="number"
                min={10}
                step={5}
                value={form.duracaoMin}
                onChange={(e) => setForm({ ...form, duracaoMin: e.target.value })}
              />
            </Field>
            <Field label="Preço (R$)">
              <TextInput
                value={form.preco}
                onChange={(e) => setForm({ ...form, preco: e.target.value })}
              />
            </Field>
          </div>
          {formError && <p className="text-sm text-[var(--danger)]">{formError}</p>}
        </div>
      </Modal>
    </div>
  );
}
