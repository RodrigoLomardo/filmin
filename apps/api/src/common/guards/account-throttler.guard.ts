import { ExecutionContext, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { AuthenticatedUser } from '../../modules/auth/interfaces/authenticated-user.interface';

type RequestWithUser = { user?: AuthenticatedUser };

/**
 * Limita por conta autenticada: a API roda atrás de proxy, então o IP seria o
 * mesmo para várias pessoas. Deve ser registrado depois do JwtAuthGuard.
 * Rotas públicas (sem conta) não entram na contagem.
 */
@Injectable()
export class AccountThrottlerGuard extends ThrottlerGuard {
  protected shouldSkip(context: ExecutionContext): Promise<boolean> {
    const { user } = context.switchToHttp().getRequest<RequestWithUser>();
    return Promise.resolve(!user);
  }

  protected getTracker(req: Record<string, any>): Promise<string> {
    return Promise.resolve((req as RequestWithUser).user!.profileId);
  }
}
