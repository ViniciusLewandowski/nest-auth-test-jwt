// Este arquivo define o modulo raiz da API; ele junta controller principal, service principal e auth.
// Importa o decorator Module do Nest; ele transforma uma classe em modulo da aplicacao.
import { Module } from '@nestjs/common';
// Importa o AppController; ele expoe a rota protegida GET /health.
import { AppController } from './app.controller';
// Importa o AppService; ele entrega a resposta simples da rota /health.
import { AppService } from './app.service';
// Importa o AuthModule; ele referencia toda a parte de cadastro e login.
import { AuthModule } from './auth/auth.module';

// Declara o modulo raiz da aplicacao; o Nest le esse bloco para saber quais modulos carregar.
@Module({
  // Registra o AuthModule dentro do AppModule; assim as rotas /auth ficam disponiveis.
  imports: [AuthModule],
  // Registra o AppController; ele atende a rota protegida /health.
  controllers: [AppController],
  // Registra o AppService; ele concentra a resposta devolvida pelo controller.
  providers: [AppService],
})
// Exporta a classe AppModule; ela e usada em main.ts pelo NestFactory.create(AppModule).
export class AppModule {}
