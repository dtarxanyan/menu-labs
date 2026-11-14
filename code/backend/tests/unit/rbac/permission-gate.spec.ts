import { PermissionGate } from '../../../src/rbac/permission-gate';
import type { PersonHere } from '../../../src/rbac/policies';
import { routePolicy } from '../../../src/rbac/route-policy';

class MenuController {
  showMenu() {
    return 'menu';
  }

  editMenu() {
    return 'edited';
  }

  deleteMenu() {
    return 'deleted';
  }
}

const editorPermission = 'can_edit';
const anna: PersonHere = {
  identityId: 'anna',
  permissions: new Set([editorPermission]),
};
const boris: PersonHere = { identityId: 'boris', permissions: new Set() };

const gate = new PermissionGate([
  routePolicy({
    controller: MenuController,
    method: 'showMenu',
    policy: () => true,
  }),
  routePolicy({
    controller: MenuController,
    method: 'editMenu',
    policy: (person) => person.permissions.has(editorPermission),
  }),
]);

describe('PermissionGate', () => {
  describe('allows', () => {
    // AC5 — the policy of the action decides
    it("runs the action's own policy", () => {
      expect(gate.allows('menu.editMenu', anna)).toBe(true);
      expect(gate.allows('menu.editMenu', boris)).toBe(false);
      expect(gate.allows('menu.showMenu', boris)).toBe(true);
    });

    it('refuses an action with no policy', () => {
      expect(gate.allows('menu.deleteMenu', anna)).toBe(false);
    });
  });

  describe('allowedActions', () => {
    // AC3
    it('lists exactly the actions whose policies say yes', () => {
      expect(gate.allowedActions(anna).sort()).toEqual([
        'menu.editMenu',
        'menu.showMenu',
      ]);
      expect(gate.allowedActions(boris)).toEqual(['menu.showMenu']);
    });
  });

  it('refuses two policies for one action', () => {
    expect(
      () =>
        new PermissionGate([
          routePolicy({
            controller: MenuController,
            method: 'showMenu',
            policy: () => true,
          }),
          routePolicy({
            controller: MenuController,
            method: 'showMenu',
            policy: () => false,
          }),
        ]),
    ).toThrow('"menu.showMenu" has more than one policy');
  });
});
