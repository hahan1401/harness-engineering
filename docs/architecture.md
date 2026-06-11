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
Repository   ← data access (in-memory for now → DB later)
```

Rule: controllers stay thin (no business logic); services hold logic; data access
is isolated so we can swap in-memory storage for a real DB without touching services.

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
    └── entities/           # domain types
```

## Persistence

Start with an **in-memory repository** (a `Map`) to keep the focus on harness
engineering, not database setup. The repository layer is an interface, so we can
introduce TypeORM/Prisma later without changing controllers or services.
