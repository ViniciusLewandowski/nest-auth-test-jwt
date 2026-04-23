// Importa o decorator Module do Nest; ele transforma uma classe em modulo da aplicacao.
import { Module } from '@nestjs/common';
// Importa o AuthModule; ele referencia toda a parte de cadastro e login.
import { AuthModule } from './auth/auth.module';

// Declara o modulo raiz da aplicacao; o Nest le esse bloco para saber quais modulos carregar.
@Module({
  // Registra o AuthModule dentro do AppModule; assim as rotas /auth ficam disponiveis.
  imports: [AuthModule],
})
// Exporta a classe AppModule; ela e usada em main.ts pelo NestFactory.create(AppModule).
export class AppModule {}
