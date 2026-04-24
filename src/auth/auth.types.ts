// Este arquivo declara os tipos compartilhados do modulo de autenticacao.
// Define o payload guardado dentro do access token.
export type AccessTokenPayload = {
  // `sub` guarda o id do usuario autenticado.
  sub: number;
  // `email` guarda o email publico do usuario para validacao e conveniencia.
  email: string;
  // `tokenId` identifica logicamente aquele token emitido.
  tokenId: string;
  // `type` diferencia esse JWT como token de acesso.
  type: 'access';
};

// Define o payload guardado dentro do refresh token.
export type RefreshTokenPayload = {
  // `sub` guarda o id do usuario dono do refresh token.
  sub: number;
  // `tokenId` identifica logicamente a emissao do refresh token.
  tokenId: string;
  // `type` diferencia esse JWT como token de renovacao.
  type: 'refresh';
};

// Define o objeto de usuario autenticado que o guard coloca na requisicao.
export type AuthenticatedUser = {
  // `userId` guarda o id do usuario autenticado.
  userId: number;
  // `email` guarda o email confirmado na sessao do banco.
  email: string;
  // `sessionId` guarda a sessao persistida que autorizou o acesso.
  sessionId: number;
};
