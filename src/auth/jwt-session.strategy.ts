// Este arquivo define a estrategia JWT usada nas rotas protegidas; ela valida token e sessao no banco.
// Importa Injectable e UnauthorizedException do Nest; eles registram a classe e permitem bloquear acessos invalidos.
import { Injectable, UnauthorizedException } from '@nestjs/common';
// Importa a base PassportStrategy; ela integra a estrategia do Passport ao Nest.
import { PassportStrategy } from '@nestjs/passport';
// Importa apenas o tipo Request do Express para tipar o callback de validacao.
import type { Request } from 'express';
// Importa helpers do passport-jwt para extrair o token do header Authorization.
import { ExtractJwt, Strategy } from 'passport-jwt';
// Importa o PrismaService; ele consulta a sessao persistida no banco.
import { PrismaService } from '../prisma/prisma.service';
// Importa a configuracao JWT; dela vem o segredo do access token.
import { authConfig } from './auth.config';
// Importa os tipos do payload e do usuario autenticado retornado ao Nest.
import type { AccessTokenPayload, AuthenticatedUser } from './auth.types';

// Marca a estrategia como injetavel pelo Nest.
@Injectable()
// Cria a estrategia nomeada "jwt-session", usada pelo guard JwtSessionGuard.
export class JwtSessionStrategy extends PassportStrategy(
  Strategy,
  'jwt-session',
) {
  // Recebe o PrismaService para consultar a sessao salva no banco.
  constructor(private readonly prisma: PrismaService) {
    // Configura a estrategia para ler JWT do header Bearer e validar expiracao automaticamente.
    super({
      // Diz ao Passport para extrair o token do header Authorization: Bearer <token>.
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      // Mantem a checagem de expiracao do proprio JWT ativada.
      ignoreExpiration: false,
      // Pede acesso ao objeto Request no callback validate.
      passReqToCallback: true,
      // Informa o segredo usado para verificar a assinatura do access token.
      secretOrKey: authConfig.accessTokenSecret,
    });
  }

  // Metodo chamado pelo Passport depois que a assinatura do JWT e validada.
  async validate(
    // Request completa; ela sera usada para reler o token bruto do header.
    request: Request,
    // Payload decodificado do access token.
    payload: AccessTokenPayload,
  ): Promise<AuthenticatedUser> {
    // Le o header Authorization original da requisicao.
    const authorizationHeader = request.get('authorization');
    // Remove o prefixo Bearer e mantem apenas o token bruto.
    const accessToken = authorizationHeader
      ?.replace(/^Bearer\s+/i, '')
      .trim();

    // Se nao houver token ou se o payload nao for um access token, bloqueia o acesso.
    if (!accessToken || payload.type !== 'access') {
      // Lanca 401 para impedir o uso de um token ausente ou fora do formato esperado.
      throw new UnauthorizedException('Token de acesso invalido');
    }

    // Busca a sessao no banco usando o access token recebido na requisicao.
    const session = await this.prisma.session.findUnique({
      // Procura exatamente pela sessao dona desse access token.
      where: { accessToken },
      // Inclui o usuario para conferir dados do payload e montar o retorno final.
      include: {
        user: true,
      },
    });

    // Se nao existir sessao persistida, o token nao deve ser aceito.
    if (!session) {
      // Lanca 401 porque a aplicacao nao confia apenas na assinatura do JWT.
      throw new UnauthorizedException('Sessao invalida');
    }

    // Compara o id do usuario, o email do payload e a expiracao salva no banco.
    if (
      session.userId !== payload.sub ||
      session.user.email !== payload.email ||
      session.expiresAt.getTime() <= Date.now()
    ) {
      // Lanca 401 quando a sessao nao bate com o token ou ja expirou.
      throw new UnauthorizedException('Sessao invalida ou expirada');
    }

    // Retorna o usuario autenticado que ficara disponivel na requisicao do Nest.
    return {
      // Devolve o id do usuario dono da sessao.
      userId: session.user.id,
      // Devolve o email confirmado no banco.
      email: session.user.email,
      // Devolve o id da sessao persistida que aprovou a autenticacao.
      sessionId: session.id,
    };
  }
}
