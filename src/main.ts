// Este arquivo e o ponto de entrada da aplicacao; ele sobe o servidor HTTP do Nest.
// Importa o NestFactory do pacote @nestjs/core; ele e a fabrica que cria a aplicacao Nest.
import { NestFactory } from '@nestjs/core';
// Importa o AppModule local; ele e o modulo raiz que referencia os outros modulos da API.
import { AppModule } from './app.module';

// Declara a funcao inicial da aplicacao; ela concentra o boot do servidor HTTP.
async function bootstrap() {
  // Cria uma instancia da aplicacao Nest usando o AppModule como ponto de entrada.
  const app = await NestFactory.create(AppModule);
  // Faz o servidor ouvir na porta do .env (PORT) ou usa 3000 como padrao.
  await app.listen(process.env.PORT ?? 3000);
}
// Executa a funcao bootstrap para realmente iniciar a API; void informa ao lint que a Promise foi disparada de proposito.
void bootstrap();
