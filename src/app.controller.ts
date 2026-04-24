// Este arquivo define o controller principal; aqui fica a rota protegida GET /health.
// Importa Controller e Get do Nest; eles criam rotas HTTP.
import { Controller, Get, UseGuards } from '@nestjs/common';
// Importa o AppService; ele referencia a regra simples de Hello World do template.
import { AppService } from './app.service';
// Importa o guard JWT; ele protege a rota e valida o token com o banco.
import { JwtSessionGuard } from './auth/jwt-session.guard';

// Define um controller sem prefixo; a rota fica disponivel diretamente em /health.
@Controller()
// Declara o controller padrao criado pelo template do Nest.
export class AppController {
  // Injeta o AppService; referencia o provider usado nos testes do template.
  constructor(private readonly appService: AppService) {}

  // Cria uma rota GET em /health.
  // Usa o guard para exigir um access token valido antes de entrar na rota.
  @UseGuards(JwtSessionGuard)
  @Get('health')
  // Metodo chamado quando alguem acessa GET /health.
  getHealth() {
    // Chama o AppService para retornar o status simples da API.
    return this.appService.getHealth();
  }
}
