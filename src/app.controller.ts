// Importa Controller e Get do Nest; eles criam rotas HTTP.
import { Controller, Get } from '@nestjs/common';
// Importa o AppService; ele referencia a regra simples de Hello World do template.
import { AppService } from './app.service';

// Define um controller sem prefixo; a rota fica direto na raiz /.
@Controller()
// Declara o controller padrao criado pelo template do Nest.
export class AppController {
  // Injeta o AppService; referencia o provider usado nos testes do template.
  constructor(private readonly appService: AppService) {}

  // Cria uma rota GET em /.
  @Get()
  // Metodo chamado quando alguem acessa GET /.
  getHello(): string {
    // Chama o AppService para retornar a mensagem Hello World.
    return this.appService.getHello();
  }
}
