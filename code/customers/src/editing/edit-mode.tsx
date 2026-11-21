'use client';

import type {
  ApiClient,
  ApiResult,
  StaffMenuData,
  StaffMenusData,
} from '@menu-labs/shared/api';
import { EditBar } from '@menu-labs/shared/ui/editing/edit-bar';
import { EditNotice } from '@menu-labs/shared/ui/editing/edit-notice';
import { StartEditButton } from '@menu-labs/shared/ui/editing/start-edit-button';
import { useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useApiClient } from '@/api/api-client-context';
import { currencySign } from '@/menu/price';
import type { Language } from '@/language/languages';
import { callOrSignIn } from './call-or-sign-in';
import { CategorySheet, type CategorySheetTarget } from './category-sheet';
import { DishSheet, type DishSheetTarget } from './dish-sheet';
import { MenuSheet, type MenuSheetTarget } from './menu-sheet';
import type { EditedPage } from './edit-mode-host';
import { allowedEdits, type HomeEdits, type MenuEdits } from './edits';
import { StaffHomeView } from './staff-home-view';
import { StaffMenuView } from './staff-menu-view';

type StaffPage =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'notFound' }
  | { status: 'home'; home: StaffMenusData }
  | { status: 'menu'; menu: StaffMenuData };

// How long "Saved" stays on screen.
const noticeMilliseconds = 1600;

/**
 * Edit mode: the page as staff read it — everything not deleted, marked where a guest does
 * not see it (SPEC-0002, FR20) — under the edit bar. Read again after every saved edit,
 * so the page is what is stored (ML-0019 planning). The chunk edit mode lives in.
 */
export function EditMode({
  page,
  allowed,
  onDone,
  editing = true,
  onStartEditing,
  notFound,
}: {
  page: EditedPage;
  allowed: ReadonlySet<string>;
  onDone: () => void;
  /**
   * Off: the page as staff read it, marked, with no tools and "Edit" to start — an
   * unpublished page, which a guest sees as the 404 page (ML-0019 planning).
   */
  editing?: boolean;
  onStartEditing?: () => void;
  /** Drawn when staff cannot find the page either — a menu that is not there. */
  notFound?: ReactNode;
}) {
  const translate = useTranslations('editing');
  const getApiClient = useApiClient();
  const [staffPage, setStaffPage] = useState<StaffPage>({ status: 'loading' });
  const [adminAddress, setAdminAddress] = useState<string | null>(null);
  const [notice, setNotice] = useState<'saved' | 'failed' | null>(null);
  const [dishSheet, setDishSheet] = useState<DishSheetTarget | null>(null);
  const [categorySheet, setCategorySheet] =
    useState<CategorySheetTarget | null>(null);
  const [menuSheet, setMenuSheet] = useState<MenuSheetTarget | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const reload = useCallback(async () => {
    const apiClient = getApiClient();
    if (page.kind === 'home') {
      const result = await callOrSignIn(apiClient, (api) =>
        api.staff.menus.list(),
      );
      setStaffPage(
        result.outcome === 'success'
          ? { status: 'home', home: result.data }
          : { status: 'failed' },
      );
      return;
    }
    const result = await callOrSignIn(apiClient, (api) =>
      api.staff.menus.find(page.slug),
    );
    setStaffPage(
      result.outcome === 'success'
        ? { status: 'menu', menu: result.data }
        : result.outcome === 'error' && result.statusCode === 404
          ? { status: 'notFound' }
          : { status: 'failed' },
    );
  }, [getApiClient, page]);

  useEffect(() => {
    void reload();
    void getApiClient()
      .pages.getLinks()
      .then((links) =>
        setAdminAddress(
          links.outcome === 'success'
            ? (links.data.restaurant?.adminUrl ?? null)
            : null,
        ),
      );
  }, [getApiClient, reload]);

  const showNotice = useCallback((kind: 'saved' | 'failed') => {
    clearTimeout(noticeTimer.current);
    setNotice(kind);
    noticeTimer.current = setTimeout(() => setNotice(null), noticeMilliseconds);
  }, []);
  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  /**
   * One edit: sent at once, no draft (SPEC-0002, FR21); then the page read again, so it
   * shows what is stored with the API's marks (ML-0019 planning). A 401 has already sent
   * the person to sign in.
   */
  const save = useCallback(
    async (call: (api: ApiClient) => Promise<ApiResult<unknown>>) => {
      const result = await callOrSignIn(getApiClient(), call);
      if (result.outcome === 'success') {
        await reload();
        showNotice('saved');
        return;
      }
      if (!(result.outcome === 'error' && result.statusCode === 401)) {
        showNotice('failed');
      }
    },
    [getApiClient, reload, showNotice],
  );

  // Not editing yet: the page with no tools.
  const editsAllowed = editing ? allowed : new Set<string>();
  const menuId = staffPage.status === 'menu' ? staffPage.menu.menu.id : null;
  // The language a sheet opens in: the restaurant's, from either page (SPEC-0002, FR8).
  const restaurantLanguage =
    staffPage.status === 'menu'
      ? (staffPage.menu.restaurant.language as Language)
      : staffPage.status === 'home'
        ? (staffPage.home.restaurant.language as Language)
        : null;
  const menuEdits = allowedEdits<MenuEdits>(
    {
      hideDish: (dish) => void save((api) => api.staff.dishes.hide(dish.id)),
      showDish: (dish) => void save((api) => api.staff.dishes.show(dish.id)),
      editDish: (dish) => setDishSheet({ mode: 'edit', dish }),
      addDish: (category) => setDishSheet({ mode: 'create', category }),
      hideCategory: (category) =>
        void save((api) => api.staff.categories.hide(category.id)),
      showCategory: (category) =>
        void save((api) => api.staff.categories.show(category.id)),
      editCategory: (category) => setCategorySheet({ mode: 'edit', category }),
      addCategory: () => setCategorySheet({ mode: 'create' }),
      editMenu: () => menuId && setMenuSheet({ mode: 'edit', menuId }),
      publishMenu: (published) =>
        menuId &&
        void save((api) =>
          published
            ? api.staff.menus.publish(menuId)
            : api.staff.menus.unpublish(menuId),
        ),
    },
    editsAllowed,
  );
  const homeEdits = allowedEdits<HomeEdits>(
    {
      publishRestaurant: (published) =>
        void save((api) =>
          published
            ? api.staff.restaurant.publish()
            : api.staff.restaurant.unpublish(),
        ),
      addMenu: () => setMenuSheet({ mode: 'create' }),
    },
    editsAllowed,
  );

  if (staffPage.status === 'notFound' && notFound) {
    return notFound;
  }
  const headerActions = !editing && onStartEditing && (
    <StartEditButton label={translate('edit')} onClick={onStartEditing} />
  );

  return (
    <>
      {editing && (
        <EditBar
          title={translate('editBar.title')}
          toAdmin={
            adminAddress
              ? { label: translate('editBar.toAdmin'), address: adminAddress }
              : null
          }
          done={{ label: translate('editBar.done'), onClick: onDone }}
        />
      )}
      {staffPage.status === 'loading' && (
        <p className="mx-auto max-w-[640px] px-4 py-8 text-muted-foreground">
          {translate('loading')}
        </p>
      )}
      {(staffPage.status === 'failed' || staffPage.status === 'notFound') && (
        <div className="mx-auto grid max-w-[640px] justify-items-start gap-3 px-4 py-8">
          <p>{translate('couldNotLoad')}</p>
          <button
            type="button"
            onClick={() => void reload()}
            className="rounded-full border px-4 py-2 text-sm font-medium"
          >
            {translate('tryAgain')}
          </button>
        </div>
      )}
      {staffPage.status === 'home' && (
        <StaffHomeView
          home={staffPage.home}
          edits={homeEdits}
          headerActions={headerActions}
        />
      )}
      {staffPage.status === 'menu' && (
        <StaffMenuView
          menu={staffPage.menu}
          edits={menuEdits}
          headerActions={headerActions}
        />
      )}
      {staffPage.status === 'menu' && dishSheet && (
        <DishSheet
          target={dishSheet}
          restaurantLanguage={staffPage.menu.restaurant.language as Language}
          currencySign={currencySign(staffPage.menu.restaurant.currency)}
          photoProportion={staffPage.menu.imageProportions.dish}
          onClose={() => setDishSheet(null)}
          onSaved={() => {
            setDishSheet(null);
            void reload().then(() => showNotice('saved'));
          }}
        />
      )}
      {staffPage.status === 'menu' && categorySheet && (
        <CategorySheet
          target={categorySheet}
          menuId={staffPage.menu.menu.id}
          restaurantLanguage={staffPage.menu.restaurant.language as Language}
          photoProportion={staffPage.menu.imageProportions.category}
          allowed={allowed}
          onClose={() => setCategorySheet(null)}
          onSaved={() => {
            setCategorySheet(null);
            void reload().then(() => showNotice('saved'));
          }}
        />
      )}
      {restaurantLanguage && menuSheet && (
        <MenuSheet
          target={menuSheet}
          restaurantLanguage={restaurantLanguage}
          onClose={() => setMenuSheet(null)}
          onSaved={() => {
            setMenuSheet(null);
            void reload().then(() => showNotice('saved'));
          }}
        />
      )}
      {notice && (
        <EditNotice kind={notice} text={translate(`notice.${notice}`)} />
      )}
    </>
  );
}
