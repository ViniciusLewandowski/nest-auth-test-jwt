// Este arquivo monta o modulo de autenticacao; ele registra controller, service, guard e estrategia JWT.
// Importa o decorator Module do Nest; ele organiza controllers, providers e imports.
import { Module } from '@nestjs/common';
// Importa o JwtModule; ele assina e verifica os tokens da aplicacao.
import { JwtModule } from '@nestjs/jwt';
// Importa o PassportModule; ele integra guard/strategy com o Nest.
import { PassportModule } from '@nestjs/passport';
// Importa o controller local; ele referencia as rotas HTTP /auth/register e /auth/login.
import { AuthController } from './auth.controller';
// Importa o service local; ele referencia as regras de cadastro, login, hash e banco.
import { AuthService } from './auth.service';
// Importa o PrismaModule; ele disponibiliza o PrismaService para falar com o PostgreSQL local via Prisma.
import { PrismaModule } from '../prisma/prisma.module';
// Importa a configuracao de auth; dela vem o segredo usado pelo JwtModule.
import { authConfig } from './auth.config';
// Importa o guard reutilizavel usado nas rotas protegidas.
import { JwtSessionGuard } from './jwt-session.guard';
// Importa a estrategia Passport que valida JWT + sessao no banco.
import { JwtSessionStrategy } from './jwt-session.strategy';

// Declara o modulo de autenticacao; ele junta as pecas relacionadas a auth.
@Module({
  // Importa o PrismaModule; assim o AuthService consegue receber PrismaService no construtor.
  imports: [
    // Disponibiliza PrismaService para o AuthService e para a strategy.
    PrismaModule,
    // Habilita a infraestrutura base do Passport no modulo.
    PassportModule,
    // Registra o JwtModule com o segredo usado para assinar/verificar access tokens.
    JwtModule.register({
      secret: authConfig.accessTokenSecret,
    }),
  ],
  // Registra o AuthController; ele passa a receber requisicoes HTTP.
  controllers: [AuthController],
  // Registra o AuthService; ele passa a poder ser injetado no controller.
  providers: [AuthService, JwtSessionStrategy, JwtSessionGuard],
  // Exporta pecas que podem ser reutilizadas fora do modulo, como o guard da rota /health.
  exports: [AuthService, JwtSessionGuard, JwtModule],
})
// Exporta o AuthModule; ele e importado pelo AppModule.
export class AuthModule {}
