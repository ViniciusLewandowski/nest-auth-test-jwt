// Este arquivo testa o AuthController; ele garante que o controller repassa os dados corretos para o service.
// Importa utilitarios de teste do Nest para criar um modulo em memoria.
import { Test, TestingModule } from '@nestjs/testing';
// Importa o controller de autenticacao que sera testado.
import { AuthController } from './auth.controller';
// Importa o token/classe AuthService para substituir por mock no teste.
import { AuthService } from './auth.service';

// Agrupa todos os testes do AuthController.
describe('AuthController', () => {
  // Declara a variavel que recebera a instancia real do controller.
  let controller: AuthController;
  // Declara o mock do AuthService; ele simula register e login sem rodar regra real.
  let service: {
    // Mock da funcao register usada pelo controller.
    register: jest.Mock;
    // Mock da funcao login usada pelo controller.
    login: jest.Mock;
    // Mock da funcao refresh usada pelo controller.
    refresh: jest.Mock;
  };

  // Monta um novo modulo de teste antes de cada teste.
  beforeEach(async () => {
    // Cria o objeto mockado que substitui o AuthService real.
    service = {
      // Cria uma funcao falsa para register.
      register: jest.fn(),
      // Cria uma funcao falsa para login.
      login: jest.fn(),
      // Cria uma funcao falsa para refresh.
      refresh: jest.fn(),
    };

    // Cria um modulo Nest de teste contendo o controller e o mock do service.
    const module: TestingModule = await Test.createTestingModule({
      // Registra o AuthController real no teste.
      controllers: [AuthController],
      // Registra providers usados pelo controller.
      providers: [
        {
          // Diz que quando o Nest pedir AuthService deve usar o mock abaixo.
          provide: AuthService,
          // Entrega o objeto service mockado no lugar do AuthService real.
          useValue: service,
        },
      ],
    }).compile();

    // Pega a instancia do AuthController criada pelo modulo de teste.
    controller = module.get<AuthController>(AuthController);
  });

  // Testa se o controller foi criado corretamente.
  it('should be defined', () => {
    // Espera que a instancia exista.
    expect(controller).toBeDefined();
  });

  // Testa se o endpoint de register repassa os dados corretamente.
  it('should forward register payload to the service', async () => {
    // Configura o mock register para responder sucesso.
    service.register.mockResolvedValue({ success: true });

    // Chama o metodo register do controller como se fosse uma requisicao.
    await controller.register({
      // Email de teste enviado no body.
      email: 'teste@email.com',
      // Senha de teste enviada no body.
      password: '123456',
    });

    // Confirma que o controller chamou AuthService.register com email e senha.
    expect(service.register).toHaveBeenCalledWith('teste@email.com', '123456');
  });

  // Testa se o endpoint de login repassa os dados corretamente.
  it('should forward login payload to the service', async () => {
    // Configura o mock login para responder sucesso.
    service.login.mockResolvedValue({ success: true });

    // Chama o metodo login do controller como se fosse uma requisicao.
    await controller.login({
      // Email de teste enviado no body.
      email: 'teste@email.com',
      // Senha de teste enviada no body.
      password: '123456',
    });

    // Confirma que o controller chamou AuthService.login com email e senha.
    expect(service.login).toHaveBeenCalledWith('teste@email.com', '123456');
  });

  it('should forward refresh payload to the service', async () => {
    // Configura o mock refresh para responder sucesso.
    service.refresh.mockResolvedValue({ success: true });

    // Chama o metodo refresh do controller como se fosse uma requisicao HTTP.
    await controller.refresh({
      // Refresh token de teste enviado no body.
      refreshToken: 'refresh-token-teste',
    });

    // Confirma que o controller chamou AuthService.refresh com o token informado.
    expect(service.refresh).toHaveBeenCalledWith('refresh-token-teste');
  });
});
