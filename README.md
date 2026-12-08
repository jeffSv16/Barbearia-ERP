# Barbearia ERP

Sistema de gestão pra barbearia: agenda do dia, clientes com WhatsApp, equipe, serviços e caixa.

Os dados ficam no navegador (demo persistida). O schema Prisma em `prisma/` fica pra quando ligarmos o backend.

## Rodar local

```bash
npm install
npm run dev
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000).

## O que funciona

- **Painel** — resumo do dia
- **Agenda** — marcar, confirmar, WhatsApp, conflito de horário, concluir e receber
- **Clientes** — ficha, preferência de corte, histórico
- **Profissionais** — equipe e ritmo do dia
- **Serviços** — catálogo com duração e preço
- **Caixa** — abrir, lançar, fechar

## Produção

- Vercel: `npx vercel --prod` (raiz `/`)
- GitHub Pages: push na `main` dispara o workflow (URL `/Barbearia-ERP/`)
