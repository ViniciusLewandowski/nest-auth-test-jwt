# API de teste com NestJS + Bun + Prisma

Projeto simples para cadastrar usuario, fazer login com JWT, renovar `access token` com `refresh token` e proteger rotas validando a sessao no banco com Prisma.

Agora o projeto usa PostgreSQL instalado direto no Windows, sem Docker.

## Rodando com Bun

```bash
bun install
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

O script `bun run db:start` tenta iniciar automaticamente o servico local do PostgreSQL no Windows.
Se o usuario, senha ou porta da sua instalacao forem diferentes, ajuste o `DATABASE_URL` no `.env`.

Para os tokens, configure tambem:

```env
JWT_ACCESS_SECRET="access-secret-local"
JWT_REFRESH_SECRET="refresh-secret-local"
JWT_ACCESS_TTL_SECONDS=900
JWT_REFRESH_TTL_SECONDS=604800
```

## Rotas

### `POST /auth/register`

Body:

```json
{
  "email": "teste@email.com",
  "password": "123456"
}
```

Resposta de sucesso:

```json
{
  "success": true,
  "message": "Usuario cadastrado com sucesso",
  "user": {
    "id": 1,
    "email": "teste@email.com",
    "createdAt": "2026-04-24T12:00:00.000Z"
  }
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

Resposta de sucesso:

```json
{
  "success": true,
  "message": "Login realizado com sucesso",
  "accessToken": "jwt-curto",
  "refreshToken": "jwt-longo",
  "expiresAt": "2026-04-24T12:15:00.000Z",
  "sessionId": 1,
  "user": {
    "id": 1,
    "email": "teste@email.com",
    "createdAt": "2026-04-24T12:00:00.000Z"
  }
}
```

### `POST /auth/refresh`

Body:

```json
{
  "refreshToken": "jwt-longo"
}
```

Resposta de sucesso:

```json
{
  "success": true,
  "message": "Token renovado com sucesso",
  "accessToken": "novo-jwt-curto",
  "expiresAt": "2026-04-24T12:30:00.000Z"
}
```

### `GET /health`

Rota protegida por `Authorization: Bearer <accessToken>`.

Resposta:

```json
{
  "status": "ok"
}
```

## Testando no Insomnia

1. Crie uma request `POST` para `http://localhost:3000/auth/register`.
2. Envie o body em JSON com `email` e `password`.
3. Depois crie outra request `POST` para `http://localhost:3000/auth/login`.
4. Guarde o `accessToken` e o `refreshToken` retornados no login.
5. Faça uma request `GET` para `http://localhost:3000/health` com o header `Authorization: Bearer <accessToken>`.
6. Quando o `accessToken` expirar, use `POST http://localhost:3000/auth/refresh` com o `refreshToken` para gerar um novo token de acesso.

## Scripts uteis

```bash
bun run prisma:generate
bun run db:start
bun run prisma:push
bun run prisma:migrate
bun run db:stop
bun run test
bun run test:e2e
```
