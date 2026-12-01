import { pino, type Logger } from 'pino';

import type { Env } from '../config/env.js';

export type { Logger };

/**
 * Application logger (pino, structured JSON).
 *
 * Development output is piped through `pino-pretty` for readability; tests are silent so test
 * output stays clean; production stays raw JSON for log tooling. Authorization/cookie headers
 * are redacted defensively even though the API does not use them yet.
 */
export function createLogger(nodeEnv: Env['NODE_ENV']): Logger {
  return pino({
    level: nodeEnv === 'test' ? 'silent' : 'info',
    redact: ['req.headers.authorization', 'req.headers.cookie'],
    ...(nodeEnv === 'development' && {
      transport: { target: 'pino-pretty', options: { translateTime: 'SYS:standard' } },
    }),
  });
}
