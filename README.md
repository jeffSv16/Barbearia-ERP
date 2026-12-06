# Gestão — ERP (fundação)

Aplicação React + Vite com layout administrativo SaaS/ERP.

> O site de divulgação (`Barbearia`) é outro repositório.  
> Nesta etapa **não há módulos de negócio implementados** — só a base visual e a navegação.

## Stack

- React 19
- Vite
- TypeScript
- React Router
- Tailwind CSS 4
- Lucide Icons

## Rodar

```bash
npm install
npm run dev
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000).

## Estrutura

```text
src/
  app/                 # App + router
  layouts/             # AdminLayout
  components/
    layout/            # Sidebar, Header, Breadcrumbs
    ui/                # Button, Card, Table, Badge...
  config/              # navigation.ts, app.ts
  pages/               # Dashboard + placeholders
  styles/
prisma/                # Schema preservado para fases futuras (não ligado à UI)
```

## Próximo passo

Conectar módulos (agenda, clientes, caixa…) ao layout já padronizado.
