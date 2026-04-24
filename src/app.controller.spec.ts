// Este arquivo testa o AppController; ele garante que a rota /health retorna o status esperado.
// Importa utilitarios de teste do Nest; eles criam modulos em memoria para testar.
import { Test, TestingModule } from '@nestjs/testing';
// Importa o controller que sera testado.
import { AppController } from './app.controller';
// Importa o service usado pelo controller.
import { AppService } from './app.service';

// Agrupa os testes do AppController.
describe('AppController', () => {
  // Declara a variavel que vai receber a instancia do controller nos testes.
  let appController: AppController;

  // Executa antes de cada teste para montar um modulo Nest isolado.
  beforeEach(async () => {
    // Cria um modulo de teste com o controller e o service reais.
    const app: TestingModule = await Test.createTestingModule({
      // Registra o AppController dentro do modulo de teste.
      controllers: [AppController],
      // Registra o AppService dentro do modulo de teste.
      providers: [AppService],
    }).compile();

    // Pega a instancia pronta do AppController dentro do modulo de teste.
    appController = app.get<AppController>(AppController);
  });

  // Agrupa os testes relacionados a rota raiz.
  describe('health', () => {
    // Define um teste que espera o JSON simples da rota protegida.
    it('should return the application health status', () => {
      // Chama o metodo diretamente e compara com o retorno esperado.
      expect(appController.getHealth()).toEqual({ status: 'ok' });
    });
  });
});
