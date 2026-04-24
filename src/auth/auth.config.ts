// Este arquivo centraliza as configuracoes de JWT usadas pelo modulo de autenticacao.
// Declara uma funcao auxiliar para converter texto do .env em numero positivo com fallback.
function parsePositiveInt(value: string | undefined, fallback: number): number {
  // Converte o valor vindo do ambiente para inteiro base 10; string vazia vira NaN.
  const parsedValue = Number.parseInt(value ?? '', 10);

  // Se o valor nao for um inteiro valido ou for menor/igual a zero, usa o padrao informado.
  if (Number.isNaN(parsedValue) || parsedValue <= 0) {
    // Devolve o valor default para manter a aplicacao com uma configuracao segura.
    return fallback;
  }

  // Retorna o inteiro convertido quando ele e valido.
  return parsedValue;
}

// Exporta o objeto com segredos e tempos de expiracao dos tokens.
export const authConfig = {
  // Define o segredo do access token; tenta variavel especifica, depois geral, depois fallback local.
  accessTokenSecret:
    process.env.JWT_ACCESS_SECRET ??
    process.env.JWT_SECRET ??
    'dev-access-secret',
  // Define o segredo do refresh token; tenta variavel especifica, depois geral, depois fallback local.
  refreshTokenSecret:
    process.env.JWT_REFRESH_SECRET ??
    process.env.JWT_SECRET ??
    'dev-refresh-secret',
  // Define o TTL do access token em segundos; 900 representa 15 minutos.
  accessTokenTtlSeconds: parsePositiveInt(
    process.env.JWT_ACCESS_TTL_SECONDS,
    900,
  ),
  // Define o TTL do refresh token em segundos; 604800 representa 7 dias.
  refreshTokenTtlSeconds: parsePositiveInt(
    process.env.JWT_REFRESH_TTL_SECONDS,
    604800,
  ),
};
