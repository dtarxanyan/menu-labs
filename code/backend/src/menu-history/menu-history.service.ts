import { Inject, Injectable } from '@nestjs/common';
import {
  menuHistoryRepositoryToken,
  type MenuHistoryRepository,
} from './menu-history.repository';

/**
 * Who made an edit, and through which action: the identity from `@SignedInStaff()`, the
 * action's name from `@CurrentAction()` — never written by hand.
 */
export type Editor = { identityId: string; actionName: string };

/** Every row an edit changed, grouped by table: `{ menus: [...], menu_translations: [...] }`. */
export type HistoryRecords = Record<string, object[]>;

@Injectable()
export class MenuHistoryService {
  constructor(
    @Inject(menuHistoryRepositoryToken)
    private readonly menuHistory: MenuHistoryRepository,
  ) {}

  /**
   * Keeps one edit of the restaurant in scope (ADR-0023). Called by the service that
   * makes the edit, inside its unit of work, so the edit and its history are kept
   * together or not at all (nest-dev.md, An edit's history).
   */
  record(
    editor: Editor,
    recordsBefore: HistoryRecords,
    recordsAfter: HistoryRecords,
  ): Promise<void> {
    return this.menuHistory.createMenuHistory({
      actionName: editor.actionName,
      identityId: editor.identityId,
      recordsBefore,
      recordsAfter,
    });
  }
}
