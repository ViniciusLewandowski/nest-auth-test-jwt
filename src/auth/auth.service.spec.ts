// Importa utilitarios de teste do Nest; eles montam services em memoria.
import { Test, TestingModule } from '@nestjs/testing';
// Importa o PrismaService para poder trocar ele por um mock.
import { PrismaService } from '../prisma/prisma.service';
// Importa o AuthService real; ele sera a classe testada.
import { AuthService } from './auth.service';

// Define o formato do usuario fake retornado pelo mock do Prisma.
type MockUser = {
  // Id falso do usuario.
  id: number;
  // Email salvo no mock.
  email: string;
  // Hash de senha salvo no mock.
  passwordHash: string;
  // Data fake de criacao.
  createdAt: Date;
  // Data fake de atualizacao.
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

// Define o formato tipado do Prisma mockado nos testes.
type PrismaMock = {
  // Simula o model User do Prisma.
  user: {
    // Mock da busca por email unico.
    findUnique: jest.Mock<Promise<MockUser | null>, [FindUniqueArgs]>;
    // Mock da criacao de usuario.
    create: jest.Mock<Promise<MockUser>, [CreateUserArgs]>;
  };
};

// Cria um usuario fake reaproveitando os dados que o AuthService enviaria para o Prisma.
function makeMockUser(data: CreateUserArgs['data']): MockUser {
  // Retorna um objeto no mesmo formato que o Prisma retornaria ao criar/buscar usuario.
  return {
    // Id falso retornado pelo banco.
    id: 1,
    // Email vindo do data enviado pelo AuthService.
    email: data.email,
    // Hash vindo do data enviado pelo AuthService.
    passwordHash: data.passwordHash,
    // Data fixa para deixar o teste previsivel.
    createdAt: new Date('2026-04-21T14:00:00.000Z'),
    // Data fixa para deixar o teste previsivel.
    updatedAt: new Date('2026-04-21T14:00:00.000Z'),
  };
}

// Pega com seguranca o primeiro payload usado para criar usuario no mock.
function getCreatedUserData(prisma: PrismaMock): CreateUserArgs['data'] {
  // Le a primeira chamada feita para prisma.user.create.
  const firstCreateCall = prisma.user.create.mock.calls[0];

  // Se nao houve chamada, o teste deve falhar com uma mensagem clara.
  if (!firstCreateCall) {
    // Lanca erro para indicar que o cadastro nao tentou criar usuario.
    throw new Error('Expected prisma.user.create to have been called');
  }

  // Retorna o data usado na primeira chamada de create.
  return firstCreateCall[0].data;
}

// Agrupa todos os testes do AuthService.
describe('AuthService', () => {
  // Variavel que recebe a instancia real do AuthService.
  let service: AuthService;
  // Mock do PrismaService; simula prisma.user.findUnique e prisma.user.create.
  let prisma: PrismaMock;

  // Executa antes de cada teste para criar mocks novos e evitar sujeira entre testes.
  beforeEach(async () => {
    // Cria a estrutura falsa do Prisma usada pelo AuthService.
    prisma = {
      // Simula this.prisma.user.
      user: {
        // Cria funcao falsa tipada para findUnique.
        findUnique: jest.fn<Promise<MockUser | null>, [FindUniqueArgs]>(),
        // Cria funcao falsa tipada para create.
        create: jest.fn<Promise<MockUser>, [CreateUserArgs]>(),
      },
    };

    // Cria um modulo Nest de teste com AuthService real e PrismaService mockado.
    const module: TestingModule = await Test.createTestingModule({
      // Lista os providers disponiveis no modulo de teste.
      providers: [
        // Usa o AuthService real para testar a regra de negocio.
        AuthService,
        {
          // Quando alguem pedir PrismaService, o Nest deve usar o mock.
          provide: PrismaService,
          // Entrega o objeto prisma falso como dependencia.
          useValue: prisma,
        },
      ],
    }).compile();

    // Pega a instancia do AuthService ja com PrismaService mockado.
    service = module.get<AuthService>(AuthService);
  });

  // Testa se o service foi criado.
  it('should be defined', () => {
    // Espera que a instancia do service exista.
    expect(service).toBeDefined();
  });

  // Testa o fluxo de cadastro sem bater no banco real.
  it('should register a user and save a hashed password in the database', async () => {
    // Simula que nao existe usuario com o email informado.
    prisma.user.findUnique.mockResolvedValue(null);
    // Simula a criacao do usuario pelo Prisma.
    prisma.user.create.mockImplementation(({ data }) =>
      // Retorna Promise porque o Prisma real tambem e assincrono.
      Promise.resolve(makeMockUser(data)),
    );

    // Chama o cadastro real no AuthService com email maiusculo para testar normalizacao.
    const response = await service.register('Teste@Email.com', '123456');

    // Guarda o payload usado na criacao para validar o hash gerado.
    const createdUserData = getCreatedUserData(prisma);

    // Confirma que o cadastro retornou sucesso.
    expect(response.success).toBe(true);
    // Confirma que o service buscou o usuario pelo email normalizado.
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      // Email esperado apos trim/toLowerCase.
      where: { email: 'teste@email.com' },
    });
    // Confirma que o service tentou criar um usuario no Prisma.
    expect(prisma.user.create).toHaveBeenCalledTimes(1);
    // Confirma que o email enviado para criacao estava normalizado.
    expect(createdUserData.email).toBe('teste@email.com');
    // Confirma que o passwordHash gerado nao contem a senha pura.
    expect(createdUserData.passwordHash).not.toContain('123456');
  });

  // Testa se o login funciona quando senha e email estao corretos.
  it('should validate login with stored credentials', async () => {
    // Simula que o email ainda nao existe antes do cadastro.
    prisma.user.findUnique.mockResolvedValue(null);
    // Simula a criacao do usuario e captura o hash gerado pelo service.
    prisma.user.create.mockImplementation(({ data }) =>
      // Retorna Promise porque o Prisma real tambem e assincrono.
      Promise.resolve(makeMockUser(data)),
    );

    // Cadastra um usuario usando a regra real de hash.
    await service.register('teste@email.com', '123456');

    // Guarda o payload usado na criacao para reaproveitar o hash no login.
    const createdUserData = getCreatedUserData(prisma);

    // Simula que a busca do login encontrou o usuario cadastrado.
    prisma.user.findUnique.mockResolvedValue(makeMockUser(createdUserData));

    // Tenta fazer login com a senha correta.
    const response = await service.login('teste@email.com', '123456');

    // Confirma que a resposta do login foi sucesso.
    expect(response).toMatchObject({
      // Campo de sucesso esperado.
      success: true,
      // Mensagem esperada.
      message: 'Login realizado com sucesso',
    });
  });

  // Testa se o login falha quando a senha esta errada.
  it('should reject login with an invalid password', async () => {
    // Simula que nao ha usuario antes do cadastro.
    prisma.user.findUnique.mockResolvedValue(null);
    // Simula a criacao do usuario pelo Prisma.
    prisma.user.create.mockImplementation(({ data }) =>
      // Retorna Promise porque o Prisma real tambem e assincrono.
      Promise.resolve(makeMockUser(data)),
    );

    // Cadastra o usuario com a senha correta.
    await service.register('teste@email.com', '123456');

    // Guarda o payload usado na criacao para reaproveitar o hash no login.
    const createdUserData = getCreatedUserData(prisma);

    // Simula que o login encontrou o usuario no banco.
    prisma.user.findUnique.mockResolvedValue(makeMockUser(createdUserData));

    // Tenta login com senha diferente da cadastrada.
    const response = await service.login('teste@email.com', 'senha-errada');

    // Confirma que a resposta indica credenciais invalidas.
    expect(response).toMatchObject({
      // Campo de falha esperado.
      success: false,
      // Mensagem esperada quando email ou senha nao batem.
      message: 'Email ou senha invalidos',
    });
  });
});
