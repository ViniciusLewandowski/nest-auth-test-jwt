// Este arquivo encapsula o PrismaClient dentro do Nest para facilitar a injecao no resto da API.
// Importa o decorator Injectable do Nest; ele permite injetar essa classe em outros services.
import { Injectable } from '@nestjs/common';
// Importa o PrismaClient gerado por @prisma/client; ele referencia o schema em prisma/schema.prisma.
import { PrismaClient } from '@prisma/client';

// Marca essa classe como injetavel pelo Nest; referencia o sistema de dependency injection.
@Injectable()
// Cria o PrismaService herdando tudo do PrismaClient; isso libera this.prisma.user.findUnique, create etc.
export class PrismaService extends PrismaClient {}
