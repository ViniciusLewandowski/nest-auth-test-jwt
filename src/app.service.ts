// Importa Injectable do Nest; ele permite que essa classe seja injetada.
import { Injectable } from '@nestjs/common';

// Marca o AppService como provider injetavel pelo Nest.
@Injectable()
// Declara o service padrao do template do Nest.
export class AppService {
  // Metodo simples usado pelo AppController na rota GET /.
  getHello(): string {
    // Retorna a mensagem padrao do template.
    return 'Hello World!';
  }
}
