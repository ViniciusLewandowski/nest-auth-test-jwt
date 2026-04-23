// Importa Body, Controller, HttpCode e Post do Nest; eles referenciam partes da camada HTTP.
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
// Importa o AuthService; o controller usa ele para executar cadastro e login.
import { AuthService } from './auth.service';

// Define o formato esperado do body recebido no Insomnia ou em qualquer cliente HTTP.
type AuthBody = {
  // Campo email recebido no JSON da requisicao.
  email: string;
  // Campo password recebido no JSON da requisicao.
  password: string;
};

// Define o prefixo das rotas deste controller; tudo aqui comeca com /auth.
@Controller('auth')
// Declara o controller responsavel pelas rotas de autenticacao.
export class AuthController {
  // Injeta o AuthService no controller; referencia o provider registrado em auth.module.ts.
  constructor(private readonly authService: AuthService) {}

  // Cria uma rota POST em /auth/register.
  @Post('register')
  // Metodo chamado quando chega uma requisicao POST /auth/register.
  async register(@Body() body: AuthBody) {
    // Extrai email e password do body JSON enviado pelo Insomnia.
    const { email, password } = body;
    // Chama a regra de cadastro no AuthService e devolve a resposta para o cliente HTTP.
    return this.authService.register(email, password);
  }

  // Define que essa rota deve responder HTTP 200 em caso de retorno normal.
  @HttpCode(200)
  // Cria uma rota POST em /auth/login.
  @Post('login')
  // Metodo chamado quando chega uma requisicao POST /auth/login.
  async login(@Body() body: AuthBody) {
    // Extrai email e password do body JSON enviado pelo Insomnia.
    const { email, password } = body;
    // Chama a regra de login no AuthService e devolve a resposta para o cliente HTTP.
    return this.authService.login(email, password);
  }
}
