// Este arquivo define o guard de autenticacao; ele conecta o Nest a estrategia JWT da sessao.
// Importa Injectable do Nest; ele permite registrar o guard no sistema de injecao.
import { Injectable } from '@nestjs/common';
// Importa o AuthGuard do Passport; ele executa a estrategia nomeada automaticamente.
import { AuthGuard } from '@nestjs/passport';

// Marca o guard como injetavel pelo Nest.
@Injectable()
// Cria um guard que delega a autenticacao para a estrategia "jwt-session".
export class JwtSessionGuard extends AuthGuard('jwt-session') {}
