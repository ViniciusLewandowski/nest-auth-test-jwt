// Importa o tipo INestApplication; ele representa uma aplicacao Nest em teste.
import { INestApplication } from '@nestjs/common';
// Importa utilitarios de teste do Nest para montar a aplicacao em memoria.
import { Test, TestingModule } from '@nestjs/testing';
// Importa supertest; ele faz requisicoes HTTP contra a API de teste.
import request from 'supertest';
// Importa o tipo App usado pelo supertest para tipar o servidor HTTP de teste.
import { App } from 'supertest/types';
// Importa o PrismaService para substituir por mock no teste e2e.
import { PrismaService } from './../src/prisma/prisma.service';
// Importa o AppModule real; o teste sobe a aplicacao inteira a partir dele.
import { AppModule } from './../src/app.module';

// Define o formato de usuario usado no banco em memoria do teste.
type InMemoryUser = {
  // Id fake do usuario.
  id: number;
  // Email fake salvo em memoria.
  email: string;
  // Hash de senha fake/real gerado pelo AuthService.
  passwordHash: string;
  // Data de criacao fake.
  createdAt: Date;
  // Data de atualizacao fake.
  updatedAt: Date;
};

// Define o argumento esperado pelo mock de prisma.user.findUnique.
type FindUniqueArgs = {
  // where representa o filtro usado pelo Prisma.
  where: {
    // Email unico usado para buscar usuario.
    email: string;
  };
};

// Define o argumento esperado pelo mock de prisma.user.create.
type CreateUserArgs = {
  // data representa os campos enviados para criar usuario.
  data: {
    // Email que sera salvo.
    email: string;
    // Hash da senha que sera salvo.
    passwordHash: string;
  };
};

// Define o formato do mock do Prisma usado no teste e2e.
type PrismaMock = {
  // Simula o model user do Prisma.
  user: {
    // Simula prisma.user.findUnique.
    findUnique: jest.Mock<Promise<InMemoryUser | null>, [FindUniqueArgs]>;
    // Simula prisma.user.create.
    create: jest.Mock<Promise<InMemoryUser>, [CreateUserArgs]>;
  };
};

// Define o formato esperado das respostas de register/login.
type AuthResponse = {
  // Indica se a operacao deu certo.
  success: boolean;
  // Mensagem retornada pela API.
  message: string;
  // Usuario retornado quando a operacao tem sucesso.
  user?: {
    // Email publico do usuario.
    email: string;
    // Data de criacao retornada em string no JSON.
    createdAt: string;
  };
};

// Agrupa os testes e2e do AuthController.
describe('AuthController (e2e)', () => {
  // Guarda a aplicacao Nest criada para os testes.
  let app: INestApplication<App>;
  // Guarda usuarios em memoria para simular o banco.
  let users: InMemoryUser[];
  // Mock do Prisma usado para substituir o PrismaService real.
  let prismaMock: PrismaMock;

  // Executa antes de cada teste para criar app e banco em memoria limpos.
  beforeEach(async () => {
    // Reinicia a lista de usuarios antes de cada teste.
    users = [];
    // Cria o mock do PrismaService.
    prismaMock = {
      // Simula this.prisma.user.
      user: {
        // Implementa busca por email dentro do array users.
        findUnique: jest.fn<Promise<InMemoryUser | null>, [FindUniqueArgs]>(
          ({ where: { email } }) =>
            // Retorna Promise porque o Prisma real tambem e assincrono.
            Promise.resolve(users.find((user) => user.email === email) ?? null),
        ),
        // Implementa criacao de usuario dentro do array users.
        create: jest.fn<Promise<InMemoryUser>, [CreateUserArgs]>(({ data }) => {
          // Monta um usuario fake com os dados recebidos do AuthService.
          const user: InMemoryUser = {
            // Gera id simples com base no tamanho do array.
            id: users.length + 1,
            // Salva email enviado pelo service.
            email: data.email,
            // Salva hash de senha enviado pelo service.
            passwordHash: data.passwordHash,
            // Usa data fixa para deixar o teste previsivel.
            createdAt: new Date('2026-04-21T14:00:00.000Z'),
            // Usa data fixa para deixar o teste previsivel.
            updatedAt: new Date('2026-04-21T14:00:00.000Z'),
          };

          // Adiciona o usuario fake no array em memoria.
          users.push(user);
          // Retorna Promise porque o Prisma real tambem e assincrono.
          return Promise.resolve(user);
        }),
      },
    };

    // Cria um modulo de teste usando o AppModule real.
    const moduleFixture: TestingModule = await Test.createTestingModule({
      // Importa a aplicacao inteira.
      imports: [AppModule],
    })
      // Substitui o PrismaService real pelo mock em memoria.
      .overrideProvider(PrismaService)
      // Define o valor usado no lugar do PrismaService.
      .useValue(prismaMock)
      // Compila o modulo de teste.
      .compile();

    // Cria uma instancia da aplicacao Nest em memoria.
    app = moduleFixture.createNestApplication();
    // Inicializa a aplicacao para receber requisicoes do supertest.
    await app.init();
  });

  // Executa depois de cada teste para liberar recursos da aplicacao.
  afterEach(async () => {
    // Fecha a aplicacao Nest criada para o teste.
    await app.close();
  });

  // Testa o endpoint POST /auth/register de ponta a ponta.
  it('/auth/register (POST)', () => {
    // Faz uma requisicao HTTP fake contra o servidor de teste.
    return (
      request(app.getHttpServer())
        // Define a rota POST /auth/register.
        .post('/auth/register')
        // Envia o body JSON igual no Insomnia.
        .send({ email: 'teste@email.com', password: '123456' })
        // Espera status HTTP 201, padrao de POST criado no Nest.
        .expect(201)
        // Usa then para tipar o body da resposta sem depender de any.
        .then((response) => {
          // Converte o body para o formato esperado pela API.
          const body = response.body as AuthResponse;
          // Confirma que o cadastro retornou sucesso.
          expect(body.success).toBe(true);
          // Confirma que o email retornado e o mesmo cadastrado.
          expect(body.user?.email).toBe('teste@email.com');
        })
    );
  });

  // Testa o fluxo completo: cadastra e depois faz login.
  it('/auth/login (POST)', async () => {
    // Primeiro cadastra o usuario no servidor de teste.
    await request(app.getHttpServer())
      // Chama a rota de cadastro.
      .post('/auth/register')
      // Envia email e senha.
      .send({ email: 'teste@email.com', password: '123456' })
      // Espera que o cadastro retorne criado.
      .expect(201);

    // Depois tenta fazer login com o mesmo usuario.
    const response = await request(app.getHttpServer())
      // Chama a rota de login.
      .post('/auth/login')
      // Envia o mesmo email e senha.
      .send({ email: 'teste@email.com', password: '123456' })
      // Espera status HTTP 200.
      .expect(200);

    // Converte o body para o formato esperado pela API.
    const body = response.body as AuthResponse;
    // Confirma sucesso no login.
    expect(body.success).toBe(true);
    // Confirma a mensagem esperada.
    expect(body.message).toBe('Login realizado com sucesso');
  });
});
