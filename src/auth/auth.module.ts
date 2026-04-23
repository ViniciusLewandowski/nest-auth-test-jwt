// Importa o decorator Module do Nest; ele organiza controllers, providers e imports.
import { Module } from '@nestjs/common';
// Importa o controller local; ele referencia as rotas HTTP /auth/register e /auth/login.
import { AuthController } from './auth.controller';
// Importa o service local; ele referencia as regras de cadastro, login, hash e banco.
import { AuthService } from './auth.service';
// Importa o PrismaModule; ele disponibiliza o PrismaService para falar com o Postgres.
import { PrismaModule } from '../prisma/prisma.module';

// Declara o modulo de autenticacao; ele junta as pecas relacionadas a auth.
@Module({
  // Importa o PrismaModule; assim o AuthService consegue receber PrismaService no construtor.
  imports: [PrismaModule],
  // Registra o AuthController; ele passa a receber requisicoes HTTP.
  controllers: [AuthController],
  // Registra o AuthService; ele passa a poder ser injetado no controller.
  providers: [AuthService],
})
// Exporta o AuthModule; ele e importado pelo AppModule.
export class AuthModule {}
