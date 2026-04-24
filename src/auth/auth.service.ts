// Este arquivo concentra a regra de autenticacao: cadastro, login, emissao de tokens, refresh e sessoes.
// Importa funcoes de criptografia do Node; elas protegem e comparam senhas.
import {
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
// Importa Injectable do Nest; ele permite injetar esse service em outros lugares.
import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
// Importa o JwtService; ele assina e verifica access/refresh tokens.
import { JwtService } from '@nestjs/jwt';
// Importa promisify do Node; ele transforma funcoes de callback em Promise/async-await.
import { promisify } from 'node:util';
// Importa o PrismaService; ele referencia o acesso ao PostgreSQL local via Prisma.
import { PrismaService } from '../prisma/prisma.service';
// Importa a configuracao com segredos e TTLs dos tokens.
import { authConfig } from './auth.config';
// Importa os tipos dos payloads usados dentro dos JWTs.
import type { AccessTokenPayload, RefreshTokenPayload } from './auth.types';

// Transforma a funcao scrypt, que originalmente usa callback, em uma funcao com Promise.
const scrypt = promisify(scryptCallback);

// Marca a classe como injetavel pelo Nest; referencia o provider usado em auth.module.ts.
@Injectable()
// Declara o service que guarda as regras de cadastro, login e senha.
export class AuthService {
  // Recebe o PrismaService pelo construtor; o Nest injeta automaticamente essa dependencia.
  constructor(
    // PrismaService para ler/gravar usuarios e sessoes.
    private readonly prisma: PrismaService,
    // JwtService para assinar e validar os tokens JWT.
    private readonly jwtService: JwtService,
  ) {}

  // Metodo privado para padronizar email antes de salvar ou buscar no banco.
  private normalizeEmail(email: string): string {
    // Remove espacos no inicio/fim e converte o email para minusculo.
    return email.trim().toLowerCase();
  }

  // Metodo privado que converte um TTL em uma data absoluta de expiracao.
  private buildExpirationDate(ttlSeconds: number): Date {
    // Soma o numero de segundos informado ao horario atual.
    return new Date(Date.now() + ttlSeconds * 1000);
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

  private buildAccessTokenPayload(user: {
    // Id do usuario que sera gravado em `sub`.
    id: number;
    // Email que sera gravado no payload do access token.
    email: string;
  }): AccessTokenPayload {
    // Retorna o payload que sera assinado no access token.
    return {
      // `sub` carrega o id do usuario.
      sub: user.id,
      // `email` carrega um dado publico usado pelo app.
      email: user.email,
      // `tokenId` identifica de forma unica essa emissao de token.
      tokenId: randomUUID(),
      // `type` marca esse payload como access token.
      type: 'access',
    };
  }

  // Metodo privado que monta o payload minimo do refresh token.
  private buildRefreshTokenPayload(userId: number): RefreshTokenPayload {
    // Retorna o payload do refresh token com menos informacao exposta.
    return {
      // `sub` carrega o id do usuario dono da sessao.
      sub: userId,
      // `tokenId` identifica a emissao do refresh token.
      tokenId: randomUUID(),
      // `type` marca esse payload como refresh token.
      type: 'refresh',
    };
  }

  // Metodo privado que cria a sessao persistida e devolve os dois tokens emitidos.
  private async createSession(user: {
    // Id do usuario dono da nova sessao.
    id: number;
    // Email usado para compor o payload do access token.
    email: string;
    // Data de criacao do usuario; mantida no tipo por consistencia com o retorno do Prisma.
    createdAt: Date;
  }) {
    // Calcula a expiracao absoluta do access token.
    const accessExpiresAt = this.buildExpirationDate(
      authConfig.accessTokenTtlSeconds,
    );
    // Calcula a expiracao absoluta do refresh token.
    const refreshExpiresAt = this.buildExpirationDate(
      authConfig.refreshTokenTtlSeconds,
    );

    // Assina access token e refresh token em paralelo para reduzir o tempo de resposta.
    const [accessToken, refreshToken] = await Promise.all([
      // Assina o access token com payload mais rico e TTL curto.
      this.jwtService.signAsync(this.buildAccessTokenPayload(user), {
        secret: authConfig.accessTokenSecret,
        expiresIn: authConfig.accessTokenTtlSeconds,
      }),
      // Assina o refresh token com payload minimo e TTL longo.
      this.jwtService.signAsync(this.buildRefreshTokenPayload(user.id), {
        secret: authConfig.refreshTokenSecret,
        expiresIn: authConfig.refreshTokenTtlSeconds,
      }),
    ]);

    // Persiste a sessao no banco para nao confiar apenas no JWT.
    const session = await this.prisma.session.create({
      data: {
        // Relaciona a sessao ao usuario autenticado.
        userId: user.id,
        // Salva o access token emitido para futura validacao no guard.
        accessToken,
        // Salva o refresh token emitido para o fluxo de renovacao.
        refreshToken,
        // Salva a expiracao do access token.
        expiresAt: accessExpiresAt,
        // Salva a expiracao do refresh token.
        refreshExpiresAt,
      },
    });

    // Devolve a sessao salva e os tokens emitidos ao fluxo de login.
    return {
      session,
      accessToken,
      refreshToken,
      accessExpiresAt,
      refreshExpiresAt,
    };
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
    // Busca no PostgreSQL local se ja existe usuario com esse email.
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
        id: newUser.id,
        // Email salvo no banco.
        email: newUser.email,
        // Data de criacao gerada pelo PostgreSQL/Prisma.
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

    const { session, accessToken, refreshToken, accessExpiresAt } =
      await this.createSession(user);

    // Retorna resposta de sucesso quando email existe e senha confere.
    return {
      // Indica que o login deu certo.
      success: true,
      // Mensagem de sucesso do login.
      message: 'Login realizado com sucesso',
      accessToken,
      refreshToken,
      expiresAt: accessExpiresAt,
      sessionId: session.id,
      // Retorna dados publicos do usuario logado; nao retorna passwordHash.
      user: {
        id: user.id,
        // Email encontrado no banco.
        email: user.email,
        // Data de criacao do usuario no banco.
        createdAt: user.createdAt,
      },
    };
  }

  async refresh(refreshToken: string) {
    // Exige que o refresh token seja informado no body da requisicao.
    if (!refreshToken?.trim()) {
      // Lanca 400 quando o cliente nao envia o token necessario.
      throw new BadRequestException('Refresh token e obrigatorio');
    }

    // Remove espacos acidentais do token recebido antes de consultar o banco.
    const normalizedRefreshToken = refreshToken.trim();

    // Busca a sessao que possui exatamente esse refresh token persistido.
    const session = await this.prisma.session.findUnique({
      where: { refreshToken: normalizedRefreshToken },
      include: {
        user: true,
      },
    });

    // Se nao houver sessao ou se o refresh expirou no banco, o token deve ser recusado.
    if (!session || session.refreshExpiresAt.getTime() <= Date.now()) {
      // Lanca 401 porque a renovacao nao pode continuar.
      throw new UnauthorizedException('Refresh token invalido ou expirado');
    }

    // Declara a variavel que recebera o payload validado do refresh token.
    let payload: RefreshTokenPayload;

    try {
      // Verifica assinatura e expiracao do refresh token usando o segredo correto.
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        normalizedRefreshToken,
        {
          secret: authConfig.refreshTokenSecret,
        },
      );
    } catch {
      // Se a verificacao criptografica falhar, bloqueia a renovacao.
      throw new UnauthorizedException('Refresh token invalido ou expirado');
    }

    // Confere se o payload pertence ao mesmo usuario da sessao salva e se o tipo esta correto.
    if (payload.type !== 'refresh' || payload.sub !== session.userId) {
      // Lanca 401 quando o token nao combina com a sessao persistida.
      throw new UnauthorizedException('Refresh token invalido ou expirado');
    }

    // Calcula a nova expiracao do access token renovado.
    const accessExpiresAt = this.buildExpirationDate(
      authConfig.accessTokenTtlSeconds,
    );
    // Assina um novo access token para a mesma sessao.
    const accessToken = await this.jwtService.signAsync(
      this.buildAccessTokenPayload(session.user),
      {
        secret: authConfig.accessTokenSecret,
        expiresIn: authConfig.accessTokenTtlSeconds,
      },
    );

    // Atualiza a sessao no banco para invalidar o access token anterior.
    await this.prisma.session.update({
      where: { id: session.id },
      data: {
        // Substitui o token antigo pelo novo token emitido.
        accessToken,
        // Atualiza a nova expiracao do token de acesso.
        expiresAt: accessExpiresAt,
      },
    });

    // Retorna a resposta de sucesso com o novo access token.
    return {
      success: true,
      message: 'Token renovado com sucesso',
      accessToken,
      expiresAt: accessExpiresAt,
    };
  }
}
