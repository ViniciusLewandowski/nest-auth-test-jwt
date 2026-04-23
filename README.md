# API de teste com NestJS + Bun + Prisma

Projeto simples para cadastrar e validar login com `email` e `password`, agora salvando no Postgres com Prisma.

## Rodando com Bun

```bash
bun install
```

Se voce tiver Docker Desktop instalado:

```bash
copy .env.example .env
bun run db:start
bun run prisma:push
bun run start:dev
```

A API sobe em `http://localhost:3000`.

## Banco de dados

O Prisma usa a conexao definida em `.env`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/nest_auth_test?schema=public"
```

O schema fica em `prisma/schema.prisma`.

## Rotas

### `POST /auth/register`

Body:

```json
{
  "email": "teste@email.com",
  "password": "123456"
}
```

### `POST /auth/login`

Body:

```json
{
  "email": "teste@email.com",
  "password": "123456"
}
```

## Testando no Insomnia

1. Crie uma request `POST` para `http://localhost:3000/auth/register`.
2. Envie o body em JSON com `email` e `password`.
3. Depois crie outra request `POST` para `http://localhost:3000/auth/login`.
4. Envie o mesmo body para validar o login.

## Scripts uteis

```bash
bun run prisma:generate
bun run prisma:push
bun run prisma:migrate
bun run db:start
bun run db:stop
bun run test
bun run test:e2e
```
