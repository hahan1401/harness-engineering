# Architecture

NestJS layered architecture. Each business domain is a **feature module**.

## Layering (per module)

```
HTTP request
   │
   ▼
Controller   ← routing, request/response shape, DTO validation
   │
   ▼
Service      ← business logic, orchestration (the "brain")
   │
   ▼
Repository   ← data access via TypeORM (PostgreSQL)
```

Rule: controllers stay thin (no business logic); services hold logic; data access
goes through an injected TypeORM `Repository<Entity>`, so services never build SQL
by hand.

## Planned modules

| Module | Responsibility | Phase |
|--------|----------------|-------|
| `categories` | CRUD expense categories (Food, Transport, ...) | Phase 2 (first feature) |
| `expenses` | Record/list/filter expenses, link to a category | Phase 2 |
| `budgets` | Monthly budget per category, over-budget detection | later |
| `reports` | Aggregate totals by category / month | later |
| `auth/users` | Authentication, per-user data isolation | later |

## Folder layout

```
src/
├── main.ts                 # bootstrap
├── app.module.ts           # root module, imports feature modules
└── <feature>/
    ├── <feature>.module.ts
    ├── <feature>.controller.ts
    ├── <feature>.service.ts
    ├── dto/                # request DTOs with class-validator decorators
    └── entities/           # TypeORM @Entity classes
```

## Persistence

**PostgreSQL via TypeORM.** Connection is configured in `app.module.ts` from the
`DATABASE_URL` env var (see `.env.example`). Each feature module registers its
entity with `TypeOrmModule.forFeature([Entity])` and injects the generated
`Repository<Entity>` into its service.

- Entities live in `<feature>/entities/*.ts` as `@Entity()` classes.
- `synchronize: true` is on in dev (tables auto-created from entities); switch to
  migrations before production.
- The DB runs locally on `localhost:5432`; `init.sh` (Phase 4) will verify it is
  reachable before work starts.
