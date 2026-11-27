# Plan 01 — Repository structure

```
/
├── api/                 # NestJS (port 3000)
├── web/                 # Next.js App Router (port 3001)
├── data/productos.csv
├── ia/
├── docker-compose.yml   # PostgreSQL 16 (+ optional Adminer)
├── .env.example
└── README.md
```

- npm workspaces, no Nx/Turborepo, to keep it simple.
- Next steps: ORM + migrations, initial load, JWT auth, product CRUD, front end.
