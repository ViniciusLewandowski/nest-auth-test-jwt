// Este arquivo cria o modulo Prisma; ele disponibiliza acesso ao banco para os outros modulos.
// Importa o decorator Module do Nest; ele cria um modulo reutilizavel.
import { Module } from '@nestjs/common';
// Importa o PrismaService local; ele referencia o PrismaClient gerado pelo Prisma.
import { PrismaService } from './prisma.service';

// Declara o modulo Prisma; ele centraliza a configuracao de acesso ao banco.
@Module({
  // Registra o PrismaService como provider; assim o Nest pode injetar esse service em outros lugares.
  providers: [PrismaService],
  // Exporta o PrismaService; assim outros modulos, como AuthModule, conseguem usar ele.
  exports: [PrismaService],
})
// Exporta a classe PrismaModule; ela e importada por modulos que precisam acessar o banco.
export class PrismaModule {}
