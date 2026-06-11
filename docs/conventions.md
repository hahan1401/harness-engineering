# Conventions

## Naming
- Files: `kebab-case` → `create-expense.dto.ts`, `expenses.service.ts`.
- Classes: `PascalCase`; one class per file where practical.
- DTO classes end in `Dto`; entities are plain domain types.

## Validation
- Every request body is a DTO class with `class-validator` decorators
  (`@IsString`, `@IsNumber`, `@IsPositive`, `@IsOptional`, ...).
- Enable a global `ValidationPipe({ whitelist: true })` in `main.ts` so unknown
  fields are stripped and invalid requests are rejected with 400.

## Errors
- Throw Nest's built-in HTTP exceptions (`NotFoundException`,
  `BadRequestException`) from services — never return error objects.
- Money is stored as an integer number of **cents** to avoid float rounding bugs.

## Tests
- Each service has a `*.spec.ts` unit test (happy path + at least one error path).
- Each module exposes at least one e2e test hitting the real HTTP route.
- A feature is **not done** until its tests pass. See `docs/definition-of-done.md`
  (added in Phase 3).

## Persistence (TypeORM / Postgres)
- One `@Entity()` class per domain type in `<feature>/entities/`.
- Register it with `TypeOrmModule.forFeature([Entity])` in the feature module.
- Inject `@InjectRepository(Entity) private repo: Repository<Entity>` into the service.
- Use a UUID primary key: `@PrimaryGeneratedColumn('uuid')`.
- Money columns store integer cents (`int`), never floats.

## Module wiring
- New feature module is imported into `app.module.ts`.
- Keep controllers thin; put logic in services (see `docs/architecture.md`).
