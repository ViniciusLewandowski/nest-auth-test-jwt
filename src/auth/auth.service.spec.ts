// Este arquivo testa o AuthService; ele cobre cadastro, login, refresh e persistencia das sessoes.
// Importa excecoes do Nest usadas nas assercoes dos testes.
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
// Importa o JwtService para substituir por mock durante os testes.
import { JwtService } from '@nestjs/jwt';
// Importa utilitarios de teste do Nest para montar o service em memoria.
import { Test, TestingModule } from '@nestjs/testing';
// Importa o PrismaService para poder trocar o acesso real ao banco por mock.
import { PrismaService } from '../prisma/prisma.service';
// Importa o AuthService real que sera exercitado nos testes.
import { AuthService } from './auth.service';

// Define o formato de usuario falso usado pelos mocks de teste.
type MockUser = {
  // Id fake do usuario.
  id: number;
  // Email salvo no usuario fake.
  email: string;
  // Hash de senha salvo no usuario fake.
  passwordHash: string;
  // Data fake de criacao.
  createdAt: Date;
  // Data fake de atualizacao.
  updatedAt: Date;
};

// Define o argumento esperado pelo mock de prisma.user.findUnique.
type FindUniqueUserArgs = {
  // where representa o filtro usado na busca do usuario.
  where: {
    // Campo email usado para localizar o usuario.
    email: string;
  };
};

// Define o argumento esperado pelo mock de prisma.user.create.
type CreateUserArgs = {
  // data representa os campos enviados para criar o usuario.
  data: {
    // Email salvo no banco.
    email: string;
    // Hash de senha salvo no banco.
    passwordHash: string;
  };
};

// Define o argumento esperado pelo mock de prisma.session.create.
type CreateSessionArgs = {
  // data representa os campos enviados para criar a sessao.
  data: {
    // Id do usuario dono da sessao.
    userId: number;
    // Access token persistido.
    accessToken: string;
    // Refresh token persistido.
    refreshToken: string;
    // Expiracao absoluta do access token.
    expiresAt: Date;
    // Expiracao absoluta do refresh token.
    refreshExpiresAt: Date;
  };
};

// Define o argumento esperado pelo mock de prisma.session.findUnique.
type SessionLookupArgs = {
  // where representa a busca por access token ou refresh token.
  where: {
    // Access token usado pelo guard em rotas protegidas.
    accessToken?: string;
    // Refresh token usado na renovacao.
    refreshToken?: string;
  };
  // include representa relacoes carregadas junto da sessao.
  include?: {
    // Quando true, inclui o usuario relacionado.
    user: boolean;
  };
};

// Define o argumento esperado pelo mock de prisma.session.update.
type UpdateSessionArgs = {
  // where representa qual sessao sera atualizada.
  where: {
    // Id da sessao a atualizar.
    id: number;
  };
  // data representa os campos alterados na sessao.
  data: {
    // Novo access token persistido.
    accessToken: string;
    // Nova expiracao do access token.
    expiresAt: Date;
  };
};

// Define o formato de sessao falso salvo em memoria no teste.
type MockSession = {
  // Id fake da sessao.
  id: number;
  // Id do usuario dono da sessao.
  userId: number;
  // Access token persistido.
  accessToken: string;
  // Refresh token persistido.
  refreshToken: string;
  // Data de expiracao do access token.
  expiresAt: Date;
  // Data de expiracao do refresh token.
  refreshExpiresAt: Date;
  // Data fake de criacao.
  createdAt: Date;
  // Data fake de atualizacao.
  updatedAt: Date;
};

// Define o formato da sessao quando o mock inclui tambem o usuario relacionado.
type MockSessionWithUser = MockSession & {
  // Usuario relacionado a sessao.
  user: MockUser;
};

// Define a estrutura completa do PrismaService mockado.
type PrismaMock = {
  // Mock do model user.
  user: {
    // Mock da busca de usuario por email.
    findUnique: jest.Mock<Promise<MockUser | null>, [FindUniqueUserArgs]>;
    // Mock da criacao de usuario.
    create: jest.Mock<Promise<MockUser>, [CreateUserArgs]>;
  };
  // Mock do model session.
  session: {
    // Mock da criacao de sessao.
    create: jest.Mock<Promise<MockSession>, [CreateSessionArgs]>;
    // Mock da busca de sessao por token.
    findUnique: jest.Mock<
      Promise<MockSessionWithUser | null>,
      [SessionLookupArgs]
    >;
    // Mock da atualizacao da sessao.
    update: jest.Mock<Promise<MockSession>, [UpdateSessionArgs]>;
  };
};

// Define a estrutura do JwtService mockado.
type JwtServiceMock = {
  // Mock da assinatura de tokens.
  signAsync: jest.Mock<Promise<string>, [object, object]>;
  // Mock da verificacao de tokens.
  verifyAsync: jest.Mock<Promise<object>, [string, object]>;
};

// Cria um usuario fake reaproveitando os dados enviados pelo service.
function makeMockUser(data: CreateUserArgs['data']): MockUser {
  // Retorna um objeto no formato esperado pelo Prisma.
  return {
    // Id fixo para facilitar assercoes.
    id: 1,
    // Email vindo do payload de criacao.
    email: data.email,
    // Hash vindo do payload de criacao.
    passwordHash: data.passwordHash,
    // Data fixa de criacao.
    createdAt: new Date('2026-04-21T14:00:00.000Z'),
    // Data fixa de atualizacao.
    updatedAt: new Date('2026-04-21T14:00:00.000Z'),
  };
}

// Cria uma sessao fake reaproveitando os dados recebidos pelo mock do service.
function makeMockSession(data: CreateSessionArgs['data']): MockSession {
  // Retorna uma sessao no mesmo formato do Prisma.
  return {
    // Id fixo para facilitar assercoes.
    id: 1,
    // userId vindo do payload de criacao.
    userId: data.userId,
    // Access token salvo na sessao.
    accessToken: data.accessToken,
    // Refresh token salvo na sessao.
    refreshToken: data.refreshToken,
    // Expiracao do access token.
    expiresAt: data.expiresAt,
    // Expiracao do refresh token.
    refreshExpiresAt: data.refreshExpiresAt,
    // Data fixa de criacao.
    createdAt: new Date('2026-04-21T14:00:00.000Z'),
    // Data fixa de atualizacao.
    updatedAt: new Date('2026-04-21T14:00:00.000Z'),
  };
}

// Recupera com seguranca o payload enviado ao mock de criacao de usuario.
function getCreatedUserData(prisma: PrismaMock): CreateUserArgs['data'] {
  // Le a primeira chamada feita ao mock prisma.user.create.
  const firstCreateCall = prisma.user.create.mock.calls[0];

  // Se nao houve chamada, o teste precisa falhar com mensagem clara.
  if (!firstCreateCall) {
    // Interrompe o teste porque o service nao tentou criar usuario.
    throw new Error('Expected prisma.user.create to have been called');
  }

  // Retorna o objeto data usado na primeira criacao de usuario.
  return firstCreateCall[0].data;
}

// Agrupa todos os testes do AuthService.
describe('AuthService', () => {
  // Variavel que recebera a instancia real do service.
  let service: AuthService;
  // Mock do PrismaService usado pelo service.
  let prisma: PrismaMock;
  // Mock do JwtService usado pelo service.
  let jwtService: JwtServiceMock;

  // Monta um novo modulo de teste antes de cada caso.
  beforeEach(async () => {
    // Cria o mock do Prisma com estruturas vazias para user e session.
    prisma = {
      user: {
        // Cria o mock da busca de usuario.
        findUnique: jest.fn<Promise<MockUser | null>, [FindUniqueUserArgs]>(),
        // Cria o mock da criacao de usuario.
        create: jest.fn<Promise<MockUser>, [CreateUserArgs]>(),
      },
      session: {
        // Cria o mock da criacao de sessao.
        create: jest.fn<Promise<MockSession>, [CreateSessionArgs]>(),
        // Cria o mock da busca de sessao.
        findUnique: jest.fn<
          Promise<MockSessionWithUser | null>,
          [SessionLookupArgs]
        >(),
        // Cria o mock da atualizacao de sessao.
        update: jest.fn<Promise<MockSession>, [UpdateSessionArgs]>(),
      },
    };

    // Cria o mock do JwtService usado para assinar e verificar tokens.
    jwtService = {
      // Mock da assinatura de tokens.
      signAsync: jest.fn<Promise<string>, [object, object]>(),
      // Mock da verificacao de tokens.
      verifyAsync: jest.fn<Promise<object>, [string, object]>(),
    };

    // Monta um modulo de teste com AuthService real e dependencias mockadas.
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        // Registra o AuthService real que sera testado.
        AuthService,
        {
          // Diz ao Nest para usar o mock quando alguém pedir PrismaService.
          provide: PrismaService,
          // Entrega o prisma fake no lugar do PrismaService real.
          useValue: prisma,
        },
        {
          // Diz ao Nest para usar o mock quando alguém pedir JwtService.
          provide: JwtService,
          // Entrega o jwtService fake no lugar do real.
          useValue: jwtService,
        },
      ],
    }).compile();

    // Recupera a instancia pronta do AuthService.
    service = module.get<AuthService>(AuthService);
  });

  // Confirma se o service foi criado corretamente.
  it('should be defined', () => {
    // Espera que a instancia exista.
    expect(service).toBeDefined();
  });

  // Testa o cadastro de usuario e a persistencia de senha em hash.
  it('should register a user and save a hashed password in the database', async () => {
    // Simula que nao existe usuario com o email informado.
    prisma.user.findUnique.mockResolvedValue(null);
    // Simula a criacao do usuario reaproveitando os dados enviados ao Prisma.
    prisma.user.create.mockImplementation(({ data }) =>
      Promise.resolve(makeMockUser(data)),
    );

    // Executa o cadastro com email propositalmente em maiusculo para validar normalizacao.
    const response = await service.register('Teste@Email.com', '123456');
    // Recupera o payload usado na criacao para inspecionar o hash salvo.
    const createdUserData = getCreatedUserData(prisma);

    // Confirma que o cadastro respondeu sucesso.
    expect(response.success).toBe(true);
    // Confirma que o service buscou o usuario pelo email normalizado.
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'teste@email.com' },
    });
    // Confirma que houve uma tentativa de criacao no banco.
    expect(prisma.user.create).toHaveBeenCalledTimes(1);
    // Confirma que o email foi salvo em minusculo.
    expect(createdUserData.email).toBe('teste@email.com');
    // Confirma que o hash nao contem a senha em texto puro.
    expect(createdUserData.passwordHash).not.toContain('123456');
  });

  // Testa o fluxo feliz de login com criacao de sessao e emissao de tokens.
  it('should login a user, generate tokens, and persist the session', async () => {
    // Simula que o usuario ainda nao existe antes do cadastro.
    prisma.user.findUnique.mockResolvedValueOnce(null);
    // Simula a criacao do usuario no mock do Prisma.
    prisma.user.create.mockImplementation(({ data }) =>
      Promise.resolve(makeMockUser(data)),
    );

    // Cadastra o usuario usando a regra real para gerar hash.
    await service.register('teste@email.com', '123456');

    // Recupera os dados efetivamente usados no cadastro.
    const createdUserData = getCreatedUserData(prisma);
    // Monta o usuario que sera encontrado no login.
    const storedUser = makeMockUser(createdUserData);

    // Simula a busca do usuario ja cadastrado durante o login.
    prisma.user.findUnique.mockResolvedValueOnce(storedUser);
    // Simula a emissao do access token e depois do refresh token.
    jwtService.signAsync
      .mockResolvedValueOnce('access-token-1')
      .mockResolvedValueOnce('refresh-token-1');
    // Simula a persistencia da sessao no banco.
    prisma.session.create.mockImplementation(({ data }) =>
      Promise.resolve(makeMockSession(data)),
    );

    // Executa o login com as credenciais corretas.
    const response = await service.login('teste@email.com', '123456');

    // Confirma o contrato principal de resposta do login.
    expect(response).toMatchObject({
      success: true,
      message: 'Login realizado com sucesso',
      accessToken: 'access-token-1',
      refreshToken: 'refresh-token-1',
      sessionId: 1,
      user: {
        id: 1,
        email: 'teste@email.com',
      },
    });
    // Confirma que a sessao foi salva no banco com tokens e expiracoes.
    expect(prisma.session.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 1,
        accessToken: 'access-token-1',
        refreshToken: 'refresh-token-1',
        expiresAt: expect.any(Date),
        refreshExpiresAt: expect.any(Date),
      }),
    });
  });

  // Testa o login com senha invalida.
  it('should reject login with an invalid password', async () => {
    // Simula que o usuario ainda nao existe antes do cadastro.
    prisma.user.findUnique.mockResolvedValueOnce(null);
    // Simula a criacao do usuario no banco.
    prisma.user.create.mockImplementation(({ data }) =>
      Promise.resolve(makeMockUser(data)),
    );

    // Cadastra o usuario com a senha correta.
    await service.register('teste@email.com', '123456');

    // Recupera o hash gerado para reutilizar no login.
    const createdUserData = getCreatedUserData(prisma);
    // Simula a busca do usuario pelo login.
    prisma.user.findUnique.mockResolvedValueOnce(makeMockUser(createdUserData));

    // Tenta fazer login com senha incorreta.
    const response = await service.login('teste@email.com', 'senha-errada');

    // Confirma a resposta de credenciais invalidas.
    expect(response).toMatchObject({
      success: false,
      message: 'Email ou senha invalidos',
    });
    // Confirma que nenhum token foi gerado no login invalido.
    expect(jwtService.signAsync).not.toHaveBeenCalled();
    // Confirma que nenhuma sessao foi persistida no login invalido.
    expect(prisma.session.create).not.toHaveBeenCalled();
  });

  // Testa o fluxo de refresh com atualizacao do access token persistido.
  it('should refresh the access token and update the persisted session', async () => {
    // Monta o usuario relacionado a sessao.
    const sessionUser = makeMockUser({
      email: 'teste@email.com',
      passwordHash: 'hash-seguro',
    });
    // Monta a sessao atual com tokens ainda validos.
    const currentSession = makeMockSession({
      userId: sessionUser.id,
      accessToken: 'access-token-1',
      refreshToken: 'refresh-token-1',
      expiresAt: new Date(Date.now() + 60_000),
      refreshExpiresAt: new Date(Date.now() + 120_000),
    });

    // Simula a busca da sessao pelo refresh token.
    prisma.session.findUnique.mockResolvedValue({
      ...currentSession,
      user: sessionUser,
    });
    // Simula a validacao criptografica do refresh token.
    jwtService.verifyAsync.mockResolvedValue({
      sub: sessionUser.id,
      tokenId: 'refresh-id',
      type: 'refresh',
    });
    // Simula a emissao do novo access token.
    jwtService.signAsync.mockResolvedValue('access-token-2');
    // Simula a atualizacao da sessao no banco.
    prisma.session.update.mockResolvedValue({
      ...currentSession,
      accessToken: 'access-token-2',
      expiresAt: new Date(Date.now() + 90_000),
    });

    // Executa o refresh com o token persistido.
    const response = await service.refresh('refresh-token-1');

    // Confirma a resposta de refresh bem-sucedido.
    expect(response).toMatchObject({
      success: true,
      message: 'Token renovado com sucesso',
      accessToken: 'access-token-2',
    });
    // Confirma que a sessao foi atualizada com novo access token.
    expect(prisma.session.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: {
        accessToken: 'access-token-2',
        expiresAt: expect.any(Date),
      },
    });
  });

  // Testa a falha quando o refresh token nao e enviado.
  it('should reject refresh when the token is missing', async () => {
    // Espera erro 400 quando o token vier vazio.
    await expect(service.refresh('')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  // Testa a falha quando o refresh token nao combina com a sessao salva.
  it('should reject refresh when the token does not match the stored session', async () => {
    // Monta o usuario associado a sessao.
    const sessionUser = makeMockUser({
      email: 'teste@email.com',
      passwordHash: 'hash-seguro',
    });
    // Monta a sessao persistida para o teste.
    const currentSession = makeMockSession({
      userId: sessionUser.id,
      accessToken: 'access-token-1',
      refreshToken: 'refresh-token-1',
      expiresAt: new Date(Date.now() + 60_000),
      refreshExpiresAt: new Date(Date.now() + 120_000),
    });

    // Simula a sessao encontrada pelo refresh token.
    prisma.session.findUnique.mockResolvedValue({
      ...currentSession,
      user: sessionUser,
    });
    // Simula um payload com usuario divergente do salvo no banco.
    jwtService.verifyAsync.mockResolvedValue({
      sub: 999,
      tokenId: 'refresh-id',
      type: 'refresh',
    });

    // Espera erro 401 quando o payload nao corresponde a sessao persistida.
    await expect(service.refresh('refresh-token-1')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
