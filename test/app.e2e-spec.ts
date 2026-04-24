// Este arquivo testa o fluxo completo da API em memoria: register, login, refresh e rota /health protegida.
// Importa o tipo INestApplication usado para tipar a aplicacao Nest nos testes.
import { INestApplication } from '@nestjs/common';
// Importa utilitarios de teste do Nest para subir a aplicacao em memoria.
import { Test, TestingModule } from '@nestjs/testing';
// Importa o supertest para fazer requisicoes HTTP contra a API de teste.
import request from 'supertest';
// Importa o tipo App usado pelo supertest para tipar o servidor da aplicacao.
import { App } from 'supertest/types';
// Importa o PrismaService para substitui-lo por um banco fake em memoria.
import { PrismaService } from './../src/prisma/prisma.service';
// Importa o AppModule real; o teste sobe a aplicacao inteira a partir dele.
import { AppModule } from './../src/app.module';

// Define o formato do usuario armazenado no banco fake em memoria.
type InMemoryUser = {
  // Id do usuario.
  id: number;
  // Email do usuario.
  email: string;
  // Hash da senha do usuario.
  passwordHash: string;
  // Data de criacao.
  createdAt: Date;
  // Data de atualizacao.
  updatedAt: Date;
};

// Define o formato da sessao armazenada no banco fake em memoria.
type InMemorySession = {
  // Id da sessao.
  id: number;
  // Id do usuario dono da sessao.
  userId: number;
  // Access token persistido.
  accessToken: string;
  // Refresh token persistido.
  refreshToken: string;
  // Expiracao do access token.
  expiresAt: Date;
  // Expiracao do refresh token.
  refreshExpiresAt: Date;
  // Data de criacao da sessao.
  createdAt: Date;
  // Data de atualizacao da sessao.
  updatedAt: Date;
};

// Define o argumento esperado pelo mock de prisma.user.findUnique.
type FindUniqueUserArgs = {
  // where representa o filtro usado na busca.
  where: {
    // Campo email usado para localizar o usuario.
    email: string;
  };
};

// Define o argumento esperado pelo mock de prisma.user.create.
type CreateUserArgs = {
  // data representa os campos recebidos na criacao do usuario.
  data: {
    // Email que sera salvo.
    email: string;
    // Hash da senha que sera salvo.
    passwordHash: string;
  };
};

// Define o argumento esperado pelo mock de prisma.session.create.
type CreateSessionArgs = {
  // data representa os campos recebidos na criacao da sessao.
  data: {
    // Usuario dono da sessao.
    userId: number;
    // Access token salvo.
    accessToken: string;
    // Refresh token salvo.
    refreshToken: string;
    // Expiracao do access token.
    expiresAt: Date;
    // Expiracao do refresh token.
    refreshExpiresAt: Date;
  };
};

// Define o argumento esperado pelo mock de prisma.session.findUnique.
type SessionLookupArgs = {
  // where representa a busca por token.
  where: {
    // Access token usado pelo guard.
    accessToken?: string;
    // Refresh token usado na rota de refresh.
    refreshToken?: string;
  };
  // include representa relacoes carregadas junto da sessao.
  include?: {
    // Quando true, inclui o usuario da sessao.
    user: boolean;
  };
};

// Define o argumento esperado pelo mock de prisma.session.update.
type UpdateSessionArgs = {
  // where representa qual sessao sera alterada.
  where: {
    // Id da sessao.
    id: number;
  };
  // data representa os campos alterados na sessao.
  data: {
    // Novo access token salvo no banco.
    accessToken: string;
    // Nova expiracao do access token.
    expiresAt: Date;
  };
};

// Define o formato do Prisma mockado para o teste e2e.
type PrismaMock = {
  // Mock do model user.
  user: {
    // Mock da busca de usuario por email.
    findUnique: jest.Mock<Promise<InMemoryUser | null>, [FindUniqueUserArgs]>;
    // Mock da criacao de usuario.
    create: jest.Mock<Promise<InMemoryUser>, [CreateUserArgs]>;
  };
  // Mock do model session.
  session: {
    // Mock da criacao de sessao.
    create: jest.Mock<Promise<InMemorySession>, [CreateSessionArgs]>;
    // Mock da busca de sessao por token.
    findUnique: jest.Mock<Promise<(InMemorySession & { user: InMemoryUser }) | null>, [SessionLookupArgs]>;
    // Mock da atualizacao da sessao.
    update: jest.Mock<Promise<InMemorySession>, [UpdateSessionArgs]>;
  };
};

// Define o formato da resposta do endpoint de cadastro.
type RegisterResponse = {
  // Indica se a operacao deu certo.
  success: boolean;
  // Mensagem retornada pela API.
  message: string;
  // Usuario retornado quando o cadastro tem sucesso.
  user?: {
    // Id do usuario cadastrado.
    id: number;
    // Email do usuario cadastrado.
    email: string;
    // Data de criacao serializada em JSON.
    createdAt: string;
  };
};

// Define o formato da resposta do endpoint de login.
type LoginResponse = {
  // Indica se o login foi bem-sucedido.
  success: boolean;
  // Mensagem retornada pela API.
  message: string;
  // Access token retornado ao cliente.
  accessToken: string;
  // Refresh token retornado ao cliente.
  refreshToken: string;
  // Expiracao do access token em string ISO.
  expiresAt: string;
  // Id da sessao persistida.
  sessionId: number;
  // Dados publicos do usuario autenticado.
  user: {
    // Id do usuario autenticado.
    id: number;
    // Email do usuario autenticado.
    email: string;
    // Data de criacao serializada.
    createdAt: string;
  };
};

// Define o formato da resposta do endpoint de refresh.
type RefreshResponse = {
  // Indica se a renovacao deu certo.
  success: boolean;
  // Mensagem retornada pela API.
  message: string;
  // Novo access token emitido.
  accessToken: string;
  // Nova expiracao do token em string ISO.
  expiresAt: string;
};

// Agrupa os testes e2e do fluxo completo de autenticacao e health.
describe('Auth and Health flow (e2e)', () => {
  // Guarda a aplicacao Nest levantada em memoria.
  let app: INestApplication<App>;
  // Guarda os usuarios do banco fake.
  let users: InMemoryUser[];
  // Guarda as sessoes do banco fake.
  let sessions: InMemorySession[];
  // Guarda o PrismaService mockado usado pelo AppModule.
  let prismaMock: PrismaMock;

  // Executa antes de cada teste para reiniciar a app e o banco fake.
  beforeEach(async () => {
    // Reseta a lista de usuarios em memoria.
    users = [];
    // Reseta a lista de sessoes em memoria.
    sessions = [];

    // Monta o mock do PrismaService com comportamento em memoria.
    prismaMock = {
      user: {
        // Implementa a busca de usuario por email.
        findUnique: jest.fn<Promise<InMemoryUser | null>, [FindUniqueUserArgs]>(
          ({ where: { email } }) =>
            Promise.resolve(users.find((user) => user.email === email) ?? null),
        ),
        // Implementa a criacao de usuario em memoria.
        create: jest.fn<Promise<InMemoryUser>, [CreateUserArgs]>(({ data }) => {
          // Monta um usuario fake com os dados recebidos do service.
          const user: InMemoryUser = {
            // Gera um id incremental simples.
            id: users.length + 1,
            // Salva o email enviado.
            email: data.email,
            // Salva o hash enviado.
            passwordHash: data.passwordHash,
            // Usa data fixa para deixar o teste previsivel.
            createdAt: new Date('2026-04-21T14:00:00.000Z'),
            // Usa data fixa para deixar o teste previsivel.
            updatedAt: new Date('2026-04-21T14:00:00.000Z'),
          };

          // Adiciona o usuario criado ao banco em memoria.
          users.push(user);
          // Retorna o usuario como o Prisma faria.
          return Promise.resolve(user);
        }),
      },
      session: {
        // Implementa a criacao de sessao em memoria.
        create: jest.fn<Promise<InMemorySession>, [CreateSessionArgs]>(
          ({ data }) => {
            // Monta uma sessao fake com os dados recebidos do service.
            const session: InMemorySession = {
              // Gera um id incremental simples.
              id: sessions.length + 1,
              // Salva o usuario dono da sessao.
              userId: data.userId,
              // Salva o access token emitido.
              accessToken: data.accessToken,
              // Salva o refresh token emitido.
              refreshToken: data.refreshToken,
              // Salva a expiracao do access token.
              expiresAt: data.expiresAt,
              // Salva a expiracao do refresh token.
              refreshExpiresAt: data.refreshExpiresAt,
              // Usa data fixa para manter o teste previsivel.
              createdAt: new Date('2026-04-21T14:00:00.000Z'),
              // Usa data fixa para manter o teste previsivel.
              updatedAt: new Date('2026-04-21T14:00:00.000Z'),
            };

            // Adiciona a sessao criada ao banco em memoria.
            sessions.push(session);
            // Retorna a sessao como o Prisma faria.
            return Promise.resolve(session);
          },
        ),
        // Implementa a busca de sessao por access token ou refresh token.
        findUnique: jest.fn<
          Promise<(InMemorySession & { user: InMemoryUser }) | null>,
          [SessionLookupArgs]
        >(({ where }) => {
          // Procura a sessao correta no banco em memoria.
          const session =
            sessions.find((item) =>
              where.accessToken
                ? item.accessToken === where.accessToken
                : item.refreshToken === where.refreshToken,
            ) ?? null;

          // Se nao encontrar a sessao, devolve null.
          if (!session) {
            return Promise.resolve(null);
          }

          // Procura o usuario dono da sessao encontrada.
          const user = users.find((item) => item.id === session.userId);

          // Se a sessao apontar para um usuario inexistente, devolve null.
          if (!user) {
            return Promise.resolve(null);
          }

          // Retorna a sessao junto com o usuario relacionado.
          return Promise.resolve({
            ...session,
            user,
          });
        }),
        // Implementa a atualizacao do access token da sessao.
        update: jest.fn<Promise<InMemorySession>, [UpdateSessionArgs]>(
          ({ where, data }) => {
            // Descobre o indice da sessao a ser atualizada.
            const sessionIndex = sessions.findIndex(
              (session) => session.id === where.id,
            );

            // Se a sessao nao existir, o mock falha explicitamente.
            if (sessionIndex === -1) {
              throw new Error('Session not found');
            }

            // Atualiza a sessao armazenada em memoria com o novo access token.
            sessions[sessionIndex] = {
              ...sessions[sessionIndex],
              accessToken: data.accessToken,
              expiresAt: data.expiresAt,
              updatedAt: new Date('2026-04-21T14:00:00.000Z'),
            };

            // Retorna a sessao atualizada.
            return Promise.resolve(sessions[sessionIndex]);
          },
        ),
      },
    };

    // Monta um modulo de teste usando o AppModule real.
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // Troca o PrismaService real pelo mock em memoria.
      .overrideProvider(PrismaService)
      // Informa o valor fake que deve ser usado pelo Nest.
      .useValue(prismaMock)
      // Compila o modulo completo da aplicacao.
      .compile();

    // Cria a aplicacao Nest a partir do modulo compilado.
    app = moduleFixture.createNestApplication();
    // Inicializa a aplicacao para que ela aceite requisicoes do supertest.
    await app.init();
  });

  // Executa depois de cada teste para fechar a aplicacao em memoria.
  afterEach(async () => {
    // Libera os recursos da aplicacao Nest.
    await app.close();
  });

  // Testa o endpoint de cadastro.
  it('/auth/register (POST)', async () => {
    // Faz uma requisicao HTTP POST para registrar um usuario.
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'teste@email.com', password: '123456' })
      .expect(201);

    // Converte o body para o formato esperado.
    const body = response.body as RegisterResponse;

    // Confirma que o cadastro retornou sucesso.
    expect(body.success).toBe(true);
    // Confirma que o email retornado pertence ao usuario cadastrado.
    expect(body.user?.email).toBe('teste@email.com');
  });

  // Testa o login e a criacao da sessao persistida.
  it('/auth/login (POST) should create an authenticated session', async () => {
    // Primeiro cadastra o usuario na API de teste.
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'teste@email.com', password: '123456' })
      .expect(201);

    // Depois executa o login com as mesmas credenciais.
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'teste@email.com', password: '123456' })
      .expect(200);

    // Converte o body para o formato esperado do login.
    const body = response.body as LoginResponse;

    // Confirma que o login respondeu sucesso.
    expect(body.success).toBe(true);
    // Confirma a mensagem esperada.
    expect(body.message).toBe('Login realizado com sucesso');
    // Confirma que a API devolveu access token.
    expect(body.accessToken).toEqual(expect.any(String));
    // Confirma que a API devolveu refresh token.
    expect(body.refreshToken).toEqual(expect.any(String));
    // Confirma o id da sessao criada.
    expect(body.sessionId).toBe(1);
    // Confirma que a sessao foi realmente persistida no banco fake.
    expect(sessions).toHaveLength(1);
  });

  // Testa que a rota protegida exige access token.
  it('/health (GET) should require a valid access token', async () => {
    // Sem header Authorization, a rota deve responder 401.
    await request(app.getHttpServer()).get('/health').expect(401);
  });

  // Testa que a rota protegida aceita um access token salvo no banco.
  it('/health (GET) should allow access with a persisted access token', async () => {
    // Cadastra o usuario antes de logar.
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'teste@email.com', password: '123456' })
      .expect(201);

    // Faz login para obter o access token.
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'teste@email.com', password: '123456' })
      .expect(200);

    // Converte o body do login para o formato esperado.
    const loginBody = loginResponse.body as LoginResponse;

    // Chama a rota protegida enviando o Bearer token retornado no login.
    const healthResponse = await request(app.getHttpServer())
      .get('/health')
      .set('Authorization', `Bearer ${loginBody.accessToken}`)
      .expect(200);

    // Confirma que a rota devolveu o status simples esperado.
    expect(healthResponse.body).toEqual({ status: 'ok' });
  });

  // Testa o refresh e a invalidacao pratica do access token anterior.
  it('/auth/refresh (POST) should rotate the persisted access token', async () => {
    // Cadastra o usuario antes de logar.
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'teste@email.com', password: '123456' })
      .expect(201);

    // Faz login para obter access e refresh token.
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'teste@email.com', password: '123456' })
      .expect(200);

    // Converte o body do login para o formato esperado.
    const loginBody = loginResponse.body as LoginResponse;

    // Chama a rota de refresh usando o refresh token recebido no login.
    const refreshResponse = await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refreshToken: loginBody.refreshToken })
      .expect(200);

    // Converte o body do refresh para o formato esperado.
    const refreshBody = refreshResponse.body as RefreshResponse;

    // Confirma que o refresh respondeu sucesso.
    expect(refreshBody.success).toBe(true);
    // Confirma a mensagem esperada do refresh.
    expect(refreshBody.message).toBe('Token renovado com sucesso');
    // Confirma que um novo access token foi devolvido.
    expect(refreshBody.accessToken).toEqual(expect.any(String));

    // Confirma que o access token antigo deixou de ser aceito pela rota protegida.
    await request(app.getHttpServer())
      .get('/health')
      .set('Authorization', `Bearer ${loginBody.accessToken}`)
      .expect(401);

    // Confirma que o novo access token passa na rota protegida.
    await request(app.getHttpServer())
      .get('/health')
      .set('Authorization', `Bearer ${refreshBody.accessToken}`)
      .expect(200);
  });
});
