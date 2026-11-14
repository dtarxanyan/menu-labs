import { actionNameOf } from '../../../src/rbac/action-name';

class MenuController {}
class DishCategoryController {}
class MenuService {}
class Controller {}

describe('actionNameOf', () => {
  // AC3 — names come from Nest, never by hand
  it('names an action after its controller and method', () => {
    expect(actionNameOf(MenuController, 'updateDish')).toBe('menu.updateDish');
  });

  it('starts a resource of several words in lower case and keeps the rest', () => {
    expect(actionNameOf(DishCategoryController, 'create')).toBe(
      'dishCategory.create',
    );
  });

  it('refuses a class not named <Resource>Controller', () => {
    expect(() => actionNameOf(MenuService, 'updateDish')).toThrow(
      '"MenuService" is not named <Resource>Controller',
    );
    expect(() => actionNameOf(Controller, 'updateDish')).toThrow(
      '"Controller" is not named <Resource>Controller',
    );
  });
});
