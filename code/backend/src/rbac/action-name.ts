import type { Type } from '@nestjs/common';

// Every controller is named `<Resource>Controller` (nest-dev.md, Controllers).
const controllerSuffix = 'Controller';

/**
 * The name of the action a controller method performs, taken from Nest and never written
 * by hand (ADR-0022): `MenuController`, `updateDish` → `menu.updateDish`. A renamed
 * method renames its action everywhere at once.
 */
export function actionNameOf(
  controller: Type<unknown>,
  method: string,
): string {
  const className = controller.name;
  if (!className.endsWith(controllerSuffix) || className === controllerSuffix) {
    // A controller named otherwise would give an action name nobody expects.
    throw new Error(`"${className}" is not named <Resource>Controller`);
  }
  const resource = className.slice(0, -controllerSuffix.length);
  return `${resource.charAt(0).toLowerCase()}${resource.slice(1)}.${method}`;
}
