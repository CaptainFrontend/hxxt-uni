import type { FastifyServerOptions } from 'fastify';
import pino from 'pino';

export function createLoggerOptions(level = 'info'): FastifyServerOptions['logger'] {
  return {
    level,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers["x-service-secret"]',
        '*.apiKey',
        '*.api_key',
        '*.token',
        '*.password',
      ],
      censor: '[REDACTED]',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  };
}
