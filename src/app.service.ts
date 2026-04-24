// Este arquivo concentra a regra simples da rota /health, separando a resposta do controller.
// Importa Injectable do Nest; ele permite que essa classe seja injetada.
import { Injectable } from '@nestjs/common';

// Marca o AppService como provider injetavel pelo Nest.
@Injectable()
// Declara o service padrao do template do Nest.
export class AppService {
  // Metodo simples usado pelo AppController na rota GET /health.
  getHealth() {
    // Retorna um JSON minimo para checagem de integridade da API.
    return { status: 'ok' };
  }
}
