import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthUser } from '../common/auth-user';

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  return ctx.switchToHttp().getRequest().user;
});
