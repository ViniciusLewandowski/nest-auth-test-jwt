// Importa funcoes de criptografia do Node; elas protegem e comparam senhas.
import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
// Importa Injectable do Nest; ele permite injetar esse service em outros lugares.
import { Injectable } from '@nestjs/common';
// Importa promisify do Node; ele transforma funcoes de callback em Promise/async-await.
import { promisify } from 'node:util';
// Importa o PrismaService; ele referencia o acesso ao banco PostgreSQL.
import { PrismaService } from '../prisma/prisma.service';

// Transforma a funcao scrypt, que originalmente usa callback, em uma funcao com Promise.
const scrypt = promisify(scryptCallback);

// Marca a classe como injetavel pelo Nest; referencia o provider usado em auth.module.ts.
@Injectable()
// Declara o service que guarda as regras de cadastro, login e senha.
export class AuthService {
  // Recebe o PrismaService pelo construtor; o Nest injeta automaticamente essa dependencia.
  constructor(private readonly prisma: PrismaService) {}

  // Metodo privado para padronizar email antes de salvar ou buscar no banco.
  private normalizeEmail(email: string): string {
    // Remove espacos no inicio/fim e converte o email para minusculo.
    return email.trim().toLowerCase();
  }

  // Metodo privado que transforma a senha original em um hash seguro.
  private async hashPassword(password: string): Promise<string> {
    // Cria um salt aleatorio; ele impede que senhas iguais gerem hashes iguais.
    const salt = randomBytes(16).toString('hex');
    // Usa scrypt para derivar uma chave de 64 bytes a partir da senha e do salt.
    const derivedKey = (await scrypt(password, salt, 64)) as Buffer;

    // Salva salt e hash juntos no formato salt:hash para poder validar depois no login.
    return `${salt}:${derivedKey.toString('hex')}`;
  }

  // Metodo privado que compara a senha digitada com o hash salvo no banco.
  private async verifyPassword(
    // Senha digitada pelo usuario no login.
    password: string,
    // Hash que veio do campo passwordHash da tabela User.
    passwordHash: string,
  ): Promise<boolean> {
    // Separa o salt e o hash salvo; referencia o formato criado em hashPassword.
    const [salt, hashedPassword] = passwordHash.split(':');

    // Se o hash salvo estiver quebrado ou incompleto, a senha nao pode ser validada.
    if (!salt || !hashedPassword) {
      // Retorna false para indicar que a senha nao bate.
      return false;
    }

    // Converte o hash salvo em Buffer para comparar com seguranca.
    const storedHash = Buffer.from(hashedPassword, 'hex');
    // Recalcula o hash usando a senha digitada e o mesmo salt salvo.
    const derivedKey = (await scrypt(password, salt, 64)) as Buffer;

    // Se os tamanhos forem diferentes, timingSafeEqual nao pode comparar.
    if (storedHash.length !== derivedKey.length) {
      // Retorna false porque hashes de tamanhos diferentes nunca sao iguais.
      return false;
    }

    // Compara os dois Buffers evitando vazamento por tempo de resposta.
    return timingSafeEqual(storedHash, derivedKey);
  }

  // Metodo publico chamado pelo AuthController quando chega POST /auth/register.
  async register(email: string, password: string) {
    // Valida se email e password existem e nao sao apenas espacos.
    if (!email?.trim() || !password?.trim()) {
      // Retorna uma resposta padronizada de erro para o cliente HTTP.
      return {
        // Indica que a operacao falhou.
        success: false,
        // Mensagem explicando o motivo da falha.
        message: 'Email e senha sao obrigatorios',
      };
    }

    // Normaliza o email antes de consultar ou salvar no banco.
    const normalizedEmail = this.normalizeEmail(email);
    // Busca no PostgreSQL se ja existe usuario com esse email.
    const userExists = await this.prisma.user.findUnique({
      // O where usa o campo email, que e unico em prisma/schema.prisma.
      where: { email: normalizedEmail },
    });

    // Se encontrou usuario, nao deixa cadastrar duplicado.
    if (userExists) {
      // Retorna uma resposta de erro sem criar novo registro.
      return {
        // Indica que a operacao falhou.
        success: false,
        // Mensagem informando que o email ja esta cadastrado.
        message: 'Usuario ja existe',
      };
    }

    // Cria um novo usuario na tabela User via Prisma.
    const newUser = await this.prisma.user.create({
      // data define os campos que serao enviados para o banco.
      data: {
        // Salva o email ja normalizado.
        email: normalizedEmail,
        // Salva o hash da senha, nunca a senha pura.
        passwordHash: await this.hashPassword(password),
      },
    });

    // Retorna resposta de sucesso para o cliente HTTP.
    return {
      // Indica que o cadastro deu certo.
      success: true,
      // Mensagem de sucesso do cadastro.
      message: 'Usuario cadastrado com sucesso',
      // Retorna dados publicos do usuario; nao retorna passwordHash.
      user: {
        // Email salvo no banco.
        email: newUser.email,
        // Data de criacao gerada pelo Postgres/Prisma.
        createdAt: newUser.createdAt,
      },
    };
  }

  // Metodo publico chamado pelo AuthController quando chega POST /auth/login.
  async login(email: string, password: string) {
    // Valida se email e password existem e nao sao apenas espacos.
    if (!email?.trim() || !password?.trim()) {
      // Retorna erro quando o body vem incompleto.
      return {
        // Indica que a operacao falhou.
        success: false,
        // Mensagem explicando o motivo.
        message: 'Email e senha sao obrigatorios',
      };
    }

    // Normaliza o email para buscar igual ao que foi salvo no cadastro.
    const normalizedEmail = this.normalizeEmail(email);
    // Busca o usuario no banco pelo email unico.
    const user = await this.prisma.user.findUnique({
      // where referencia o campo email do model User no Prisma.
      where: { email: normalizedEmail },
    });

    // Se o usuario nao existe, o login deve falhar.
    if (!user) {
      // Retorna erro generico para nao revelar se o email existe ou nao.
      return {
        // Indica falha no login.
        success: false,
        // Mensagem generica de credenciais invalidas.
        message: 'Email ou senha invalidos',
      };
    }

    // Compara a senha digitada com o passwordHash salvo no banco.
    const passwordMatches = await this.verifyPassword(
      // Senha recebida no body da requisicao.
      password,
      // Hash salvo no campo passwordHash da tabela User.
      user.passwordHash,
    );

    // Se a senha nao bate, o login deve falhar.
    if (!passwordMatches) {
      // Retorna erro generico de credenciais invalidas.
      return {
        // Indica falha no login.
        success: false,
        // Mensagem generica para email ou senha errados.
        message: 'Email ou senha invalidos',
      };
    }

    // Retorna resposta de sucesso quando email existe e senha confere.
    return {
      // Indica que o login deu certo.
      success: true,
      // Mensagem de sucesso do login.
      message: 'Login realizado com sucesso',
      // Retorna dados publicos do usuario logado; nao retorna passwordHash.
      user: {
        // Email encontrado no banco.
        email: user.email,
        // Data de criacao do usuario no banco.
        createdAt: user.createdAt,
      },
    };
  }
}
