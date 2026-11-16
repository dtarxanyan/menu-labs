import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { actionNameOf } from './action-name';

/**
 * The name of the action the handler performs — `staffMenu.saveTexts` — taken from Nest,
 * as the gate takes it, so a history row names exactly what the permission checked
 * (nest-dev.md, An edit's history).
 */
export const CurrentAction = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string =>
    actionNameOf(context.getClass(), context.getHandler().name),
);
