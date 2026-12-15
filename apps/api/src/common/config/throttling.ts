import type { ThrottlerModuleOptions } from '@nestjs/throttler';

export const RATE_LIMIT_MESSAGE =
  'Muitas tentativas. Aguarde um minuto e tente novamente.';

/** Limite padrão, por conta e por rota. */
export const throttlerOptions: ThrottlerModuleOptions = {
  throttlers: [{ ttl: 60_000, limit: 300 }],
  errorMessage: RATE_LIMIT_MESSAGE,
};

/** Limite mais rígido para a entrada em dupla. */
export const JOIN_GROUP_THROTTLE = { default: { ttl: 60_000, limit: 5 } };
