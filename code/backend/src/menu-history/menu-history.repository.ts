import type { HistoryRecords } from './menu-history.service';

export interface MenuHistoryRepository {
  /**
   * One edit, in the restaurant in scope. Needs a restaurant in scope; joins the unit
   * of work that is open.
   */
  createMenuHistory(menuHistory: {
    actionName: string;
    identityId: string;
    recordsBefore: HistoryRecords;
    recordsAfter: HistoryRecords;
  }): Promise<void>;
}

export const menuHistoryRepositoryToken = Symbol('MenuHistoryRepository');
