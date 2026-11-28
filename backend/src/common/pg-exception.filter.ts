import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import type { Response } from 'express';

/** Turns raw PostgreSQL constraint errors into clean HTTP answers. */
@Catch(QueryFailedError)
export class PgExceptionFilter implements ExceptionFilter {
  catch(err: QueryFailedError, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const code = (err as any).driverError?.code ?? (err as any).code;

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Erreur serveur.';
    if (code === '23505') {
      status = HttpStatus.CONFLICT;
      message = 'Cette valeur existe déjà.';
    } else if (code === '23503') {
      status = HttpStatus.CONFLICT;
      message = 'Opération impossible : cet élément est utilisé ailleurs.';
    } else if (code === '23514' || code === '22P02') {
      status = HttpStatus.BAD_REQUEST;
      message = 'Valeur invalide.';
    } else {
      console.error(err);
    }
    res.status(status).json({ statusCode: status, message });
  }
}
