# Barbearia ERP

Sistema de gestão pra barbearia: agenda do dia, clientes com WhatsApp, equipe, serviços e caixa.

Os dados rodam localmente no navegador (demo persistida). O schema Prisma na pasta `prisma/` fica pra quando ligarmos o backend de verdade.

## Stack

- React 19 + Vite + TypeScript
- React Router
- Tailwind CSS 4
- Lucide Icons

## Rodar

```bash
npm install
npm run dev
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000).

## O que já funciona

- **Painel** — resumo do dia e atalhos
- **Agenda** — horários, confirmação, WhatsApp, concluir e receber no caixa
- **Clientes** — ficha, preferência de corte, histórico
- **Profissionais** — equipe, cor na agenda, ritmo do dia
- **Serviços** — catálogo com duração e preço
- **Caixa** — abrir, lançar, fechar

## Estrutura

```text
src/
  app/           # App + router
  layouts/       # AdminLayout
  components/    # layout + UI
  config/        # navegação e app
  data/          # seed da demo
  lib/           # dinheiro, datas, WhatsApp
  pages/         # módulos
  store/         # estado local
  types/         # domínio
prisma/          # schema futuro (ainda não ligado)
```
