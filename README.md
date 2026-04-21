# API de teste com NestJS + Bun

Projeto simples para cadastrar e validar login com `email` e `password`.

Os dados ficam salvos no arquivo `storage/users.json`.

## Rodando com Bun

```bash
bun install
bun run start:dev
```

A API sobe em `http://localhost:3000`.

## Rotas

### `POST /auth/register`

Body:

```json
{
  "email": "teste@email.com",
  "password": "123456"
}
```

Resposta esperada:

```json
{
  "success": true,
  "message": "Usuario cadastrado com sucesso",
  "user": {
    "email": "teste@email.com",
    "createdAt": "2026-04-21T00:00:00.000Z"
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

Resposta esperada:

```json
{
  "success": true,
  "message": "Login realizado com sucesso",
  "user": {
    "email": "teste@email.com",
    "createdAt": "2026-04-21T00:00:00.000Z"
  }
}
```

## Testando no Insomnia

1. Crie uma request `POST` para `http://localhost:3000/auth/register`.
2. Envie o body em JSON com `email` e `password`.
3. Depois crie outra request `POST` para `http://localhost:3000/auth/login`.
4. Envie o mesmo body para validar o login.

## Testes

```bash
bun run test
bun run test:e2e
```
