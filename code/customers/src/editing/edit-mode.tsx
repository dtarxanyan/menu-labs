'use client';

import type {
  ApiClient,
  ApiResult,
  StaffCategory,
  StaffDish,
  StaffMenuCategory,
  StaffMenuData,
  StaffMenusData,
} from '@menu-labs/shared/api';
import { ConfirmDialog } from '@menu-labs/shared/ui/editing/confirm-dialog';
import { EditBar } from '@menu-labs/shared/ui/editing/edit-bar';
import { EditNotice } from '@menu-labs/shared/ui/editing/edit-notice';
import { OutsideSection } from '@menu-labs/shared/ui/editing/outside-section';
import { SheetActionRow } from '@menu-labs/shared/ui/editing/sheet-action-row';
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
import { currencySign, formatPrice } from '@/menu/price';
import type { Language } from '@/language/languages';
import { callOrSignIn } from './call-or-sign-in';
import { CategoryOrderSheet } from './category-order-sheet';
import { CategorySheet, type CategorySheetTarget } from './category-sheet';
import { DishSheet, type DishSheetTarget } from './dish-sheet';
import { MenuSheet, type MenuSheetTarget } from './menu-sheet';
import type { EditedPage } from './edit-mode-host';
import { IntoCategorySheet } from './into-category-sheet';
import { PickSheet, type PickTarget } from './pick-sheet';
import { allowedEdits, type HomeEdits, type MenuEdits } from './edits';
import { StaffHomeView } from './staff-home-view';
import { movedInList } from './sort-order';
import { StaffMenuView } from './staff-menu-view';

type StaffPage =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'notFound' }
  | { status: 'home'; home: StaffMenusData }
  | { status: 'menu'; menu: StaffMenuData };

// How long "Saved" stays on screen.
const noticeMilliseconds = 1600;

type Notice = { kind: 'saved' | 'failed'; text: string };

/** What is in no menu and in no category, shown at a menu page's end (SPEC-0002, FR25). */
type Outside = { categories: StaffCategory[]; dishes: StaffDish[] };
const nothingOutside: Outside = { categories: [], dishes: [] };

/** The question before a one-press edit, and the edit it lets through (SPEC-0002, FR38). */
type Confirmation = {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  run: () => void;
};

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
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dishSheet, setDishSheet] = useState<DishSheetTarget | null>(null);
  // The category a dish's sheet was opened in: what "Take out" takes it out of.
  const [dishSheetCategory, setDishSheetCategory] =
    useState<StaffMenuCategory | null>(null);
  const [categorySheet, setCategorySheet] =
    useState<CategorySheetTarget | null>(null);
  const [menuSheet, setMenuSheet] = useState<MenuSheetTarget | null>(null);
  const [categoryOrderOpen, setCategoryOrderOpen] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [outside, setOutside] = useState<Outside>(nothingOutside);
  // Where "+" offers one already made; kept while "New …" is open, for its "Back".
  const [pick, setPick] = useState<PickTarget | null>(null);
  // The dish of "No category" whose category is being chosen.
  const [dishToPutIn, setDishToPutIn] = useState<StaffDish | null>(null);
  // Read only in edit mode, and only what the person may read.
  const readsCategoriesOutside = editing && allowed.has('staffCategory.list');
  const readsDishesOutside = editing && allowed.has('staffDish.list');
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
    // Read with the menu, on every reload: an edit anywhere may move something in or out.
    const [result, categoriesOutside, dishesOutside] = await Promise.all([
      callOrSignIn(apiClient, (api) => api.staff.menus.find(page.slug)),
      readsCategoriesOutside
        ? apiClient.staff.categories.list({ inMenu: false })
        : null,
      readsDishesOutside
        ? apiClient.staff.dishes.list({ inCategory: false })
        : null,
    ]);
    setStaffPage(
      result.outcome === 'success'
        ? { status: 'menu', menu: result.data }
        : result.outcome === 'error' && result.statusCode === 404
          ? { status: 'notFound' }
          : { status: 'failed' },
    );
    // A list that could not be read keeps what was shown, rather than look empty.
    setOutside((shown) => ({
      categories: !readsCategoriesOutside
        ? []
        : categoriesOutside?.outcome === 'success'
          ? categoriesOutside.data.categories
          : shown.categories,
      dishes: !readsDishesOutside
        ? []
        : dishesOutside?.outcome === 'success'
          ? dishesOutside.data.dishes
          : shown.dishes,
    }));
  }, [getApiClient, page, readsCategoriesOutside, readsDishesOutside]);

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

  const showNotice = useCallback(
    (kind: 'saved' | 'failed', text?: string) => {
      clearTimeout(noticeTimer.current);
      setNotice({ kind, text: text ?? translate(`notice.${kind}`) });
      noticeTimer.current = setTimeout(
        () => setNotice(null),
        noticeMilliseconds,
      );
    },
    [translate],
  );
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

  /**
   * A move: the new order drawn at once, then sent, then the page read again — the one
   * edit not drawn only from what is stored, so an item dropped in its place does not jump
   * back while the API answers (ML-0020 planning). A failed move: the read puts it back.
   */
  const move = useCallback(
    async (
      drawAtOnce: (current: StaffPage) => StaffPage,
      call: (api: ApiClient) => Promise<ApiResult<unknown>>,
    ) => {
      setStaffPage(drawAtOnce);
      const result = await callOrSignIn(getApiClient(), call);
      if (result.outcome === 'error' && result.statusCode === 401) {
        return;
      }
      await reload();
      showNotice(result.outcome === 'success' ? 'saved' : 'failed');
    },
    [getApiClient, reload, showNotice],
  );

  /** A one-press edit: asked first, then saved as any edit is (SPEC-0002, FR38). */
  const saveOnceConfirmed = useCallback(
    (
      question: Omit<Confirmation, 'run'>,
      call: (api: ApiClient) => Promise<ApiResult<unknown>>,
    ) => setConfirmation({ ...question, run: () => void save(call) }),
    [save],
  );

  /** "Put «Lahmajo» into «Drinks»? It goes last." — then in, from any of the three ways. */
  const putInOnceConfirmed = useCallback(
    (
      texts: { title: string },
      call: (api: ApiClient) => Promise<ApiResult<unknown>>,
      then?: () => void,
    ) =>
      setConfirmation({
        title: texts.title,
        description: translate('confirm.putInNote'),
        confirmLabel: translate('confirm.putIn'),
        run: () => {
          then?.();
          void save(call);
        },
      }),
    [save, translate],
  );

  /**
   * Takes an item out of one place, once confirmed: the sheet it was pressed in closes,
   * the call, the page read again, "Taken out" — no "Bring back", the question came first
   * (ML-0020 re-plan).
   */
  const takeOut = useCallback(
    async (call: (api: ApiClient) => Promise<ApiResult<unknown>>) => {
      setDishSheet(null);
      setCategorySheet(null);
      const result = await callOrSignIn(getApiClient(), call);
      if (result.outcome === 'success') {
        await reload();
        showNotice('saved', translate('removal.takenOut'));
        return;
      }
      if (!(result.outcome === 'error' && result.statusCode === 401)) {
        showNotice('failed');
      }
    },
    [getApiClient, reload, showNotice, translate],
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
      hideDish: (dish) =>
        saveOnceConfirmed(
          {
            title: translate('confirm.hideDish', { dish: dish.name }),
            description: translate('confirm.hideDishNote'),
            confirmLabel: translate('confirm.hide'),
          },
          (api) => api.staff.dishes.hide(dish.id),
        ),
      showDish: (dish) =>
        saveOnceConfirmed(
          {
            title: translate('confirm.showDish', { dish: dish.name }),
            description: translate('confirm.showDishNote'),
            confirmLabel: translate('confirm.show'),
          },
          (api) => api.staff.dishes.show(dish.id),
        ),
      editDish: (dish, category) => {
        setDishSheetCategory(category);
        setDishSheet({ mode: 'edit', dish });
      },
      addDish: (category) => setDishSheet({ mode: 'create', category }),
      hideCategory: (category) =>
        saveOnceConfirmed(
          {
            title: translate('confirm.hideCategory', {
              category: category.name,
            }),
            description: translate('confirm.hideCategoryNote'),
            confirmLabel: translate('confirm.hide'),
          },
          (api) => api.staff.categories.hide(category.id),
        ),
      showCategory: (category) =>
        saveOnceConfirmed(
          {
            title: translate('confirm.showCategory', {
              category: category.name,
            }),
            description: translate('confirm.showCategoryNote'),
            confirmLabel: translate('confirm.show'),
          },
          (api) => api.staff.categories.show(category.id),
        ),
      editCategory: (category) => setCategorySheet({ mode: 'edit', category }),
      addCategory: () => setCategorySheet({ mode: 'create' }),
      editMenu: () => menuId && setMenuSheet({ mode: 'edit', menuId }),
      // The switch stays as stored until confirmed and read again.
      publishMenu: (published) =>
        menuId &&
        staffPage.status === 'menu' &&
        saveOnceConfirmed(
          {
            title: translate(
              published ? 'confirm.publishMenu' : 'confirm.unpublishMenu',
              { menu: staffPage.menu.menu.name },
            ),
            description: translate(
              published
                ? 'confirm.publishMenuNote'
                : 'confirm.unpublishMenuNote',
              { slug: staffPage.menu.menu.slug },
            ),
            confirmLabel: translate(
              published ? 'confirm.publish' : 'confirm.unpublish',
            ),
          },
          (api) =>
            published
              ? api.staff.menus.publish(menuId)
              : api.staff.menus.unpublish(menuId),
        ),
      moveDish: (categoryId, dishId, sortOrder) =>
        void move(
          (current) =>
            current.status === 'menu'
              ? {
                  ...current,
                  menu: {
                    ...current.menu,
                    categories: current.menu.categories.map((category) =>
                      category.id === categoryId
                        ? {
                            ...category,
                            dishes: movedInList(
                              category.dishes,
                              dishId,
                              sortOrder,
                            ),
                          }
                        : category,
                    ),
                  },
                }
              : current,
          (api) =>
            api.staff.categoryDishes.move(categoryId, dishId, { sortOrder }),
        ),
      takeOutDish: (category, dish) =>
        setConfirmation({
          title: translate('confirm.takeOutDish', {
            dish: dish.name,
            category: category.name,
          }),
          description: translate('removal.takeOutOfCategoryNote'),
          confirmLabel: translate('removal.takeOut'),
          danger: true,
          run: () =>
            void takeOut((api) =>
              api.staff.categoryDishes.remove(category.id, dish.id),
            ),
        }),
      takeOutCategory: (category) =>
        menuId &&
        staffPage.status === 'menu' &&
        setConfirmation({
          title: translate('confirm.takeOutCategory', {
            category: category.name,
            menu: staffPage.menu.menu.name,
          }),
          description: translate('removal.takeOutOfMenuNote'),
          confirmLabel: translate('removal.takeOut'),
          danger: true,
          run: () =>
            void takeOut((api) =>
              api.staff.menuCategories.remove(menuId, category.id),
            ),
        }),
      putCategoryIntoMenu: (category) =>
        menuId &&
        staffPage.status === 'menu' &&
        putInOnceConfirmed(
          {
            title: translate('confirm.putCategoryIntoMenu', {
              category: category.name,
              menu: staffPage.menu.menu.name,
            }),
          },
          (api) => api.staff.menuCategories.add(menuId, category.id),
        ),
      putDishIntoCategory: (dish) => setDishToPutIn(dish),
      // Only where all of them can be read to pick from.
      pickDish: allowed.has('staffDish.list')
        ? (category) => setPick({ kind: 'dish', category })
        : undefined,
      pickCategory: allowed.has('staffCategory.list')
        ? () => setPick({ kind: 'category' })
        : undefined,
      moveCategory: (categoryId, sortOrder) =>
        menuId &&
        void move(
          (current) =>
            current.status === 'menu'
              ? {
                  ...current,
                  menu: {
                    ...current.menu,
                    categories: movedInList(
                      current.menu.categories,
                      categoryId,
                      sortOrder,
                    ),
                  },
                }
              : current,
          (api) =>
            api.staff.menuCategories.move(menuId, categoryId, { sortOrder }),
        ),
    },
    editsAllowed,
  );
  const homeEdits = allowedEdits<HomeEdits>(
    {
      publishRestaurant: (published) =>
        staffPage.status === 'home' &&
        saveOnceConfirmed(
          {
            title: translate(
              published
                ? 'confirm.publishRestaurant'
                : 'confirm.unpublishRestaurant',
              { restaurant: staffPage.home.restaurant.name },
            ),
            description: translate(
              published
                ? 'confirm.publishRestaurantNote'
                : 'confirm.unpublishRestaurantNote',
            ),
            confirmLabel: translate(
              published ? 'confirm.publish' : 'confirm.unpublish',
            ),
          },
          (api) =>
            published
              ? api.staff.restaurant.publish()
              : api.staff.restaurant.unpublish(),
        ),
      addMenu: () => setMenuSheet({ mode: 'create' }),
      moveMenu: (movedMenuId, sortOrder) =>
        void move(
          (current) =>
            current.status === 'home'
              ? {
                  ...current,
                  home: {
                    ...current.home,
                    menus: movedInList(
                      current.home.menus,
                      movedMenuId,
                      sortOrder,
                    ),
                  },
                }
              : current,
          (api) => api.staff.menus.move(movedMenuId, { sortOrder }),
        ),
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
          onOrderCategories={
            menuEdits.moveCategory && (() => setCategoryOrderOpen(true))
          }
          outside={
            <>
              {menuEdits.putCategoryIntoMenu &&
                outside.categories.length > 0 && (
                  <OutsideSection
                    title={translate('outside.noMenu')}
                    description={translate('outside.noMenuDescription')}
                    buttonLabel={translate('outside.intoThisMenu')}
                    items={outside.categories}
                    onPick={(categoryId) => {
                      const category = outside.categories.find(
                        (candidate) => candidate.id === categoryId,
                      );
                      if (category) {
                        menuEdits.putCategoryIntoMenu?.(category);
                      }
                    }}
                  />
                )}
              {menuEdits.putDishIntoCategory && outside.dishes.length > 0 && (
                <OutsideSection
                  title={translate('outside.noCategory')}
                  description={translate('outside.noCategoryDescription')}
                  buttonLabel={translate('outside.intoCategory')}
                  items={outside.dishes.map((dish) => ({
                    id: dish.id,
                    name: dish.name,
                    note: formatPrice(
                      dish.price,
                      staffPage.menu.restaurant.currency,
                    ),
                  }))}
                  onPick={(dishId) => {
                    const dish = outside.dishes.find(
                      (candidate) => candidate.id === dishId,
                    );
                    if (dish) {
                      menuEdits.putDishIntoCategory?.(dish);
                    }
                  }}
                />
              )}
            </>
          }
        />
      )}
      {staffPage.status === 'menu' && menuEdits.putDishIntoCategory && (
        <IntoCategorySheet
          dish={dishToPutIn}
          menuName={staffPage.menu.menu.name}
          categories={staffPage.menu.categories}
          onClose={() => setDishToPutIn(null)}
          onPick={(dish, category) => {
            setDishToPutIn(null);
            putInOnceConfirmed(
              {
                title: translate('confirm.putDishIntoCategory', {
                  dish: dish.name,
                  category: category.name,
                }),
              },
              (api) => api.staff.categoryDishes.add(category.id, dish.id),
            );
          }}
        />
      )}
      {staffPage.status === 'menu' && menuEdits.moveCategory && (
        <CategoryOrderSheet
          open={categoryOrderOpen}
          onOpenChange={setCategoryOrderOpen}
          menuName={staffPage.menu.menu.name}
          categories={staffPage.menu.categories}
          onMove={menuEdits.moveCategory}
        />
      )}
      {staffPage.status === 'menu' && pick && (
        <PickSheet
          target={pick}
          menu={staffPage.menu}
          // Hidden, not gone, while "New …" is open.
          open={!dishSheet && !categorySheet}
          onNew={
            pick.kind === 'dish'
              ? menuEdits.addDish && (() => menuEdits.addDish?.(pick.category))
              : menuEdits.addCategory
          }
          onClose={() => setPick(null)}
          onPick={(item) => {
            const menu = staffPage.menu.menu;
            putInOnceConfirmed(
              {
                title:
                  pick.kind === 'dish'
                    ? translate('confirm.putDishIntoCategory', {
                        dish: item.name,
                        category: pick.category.name,
                      })
                    : translate('confirm.putCategoryIntoMenu', {
                        category: item.name,
                        menu: menu.name,
                      }),
              },
              (api) =>
                pick.kind === 'dish'
                  ? api.staff.categoryDishes.add(pick.category.id, item.id)
                  : api.staff.menuCategories.add(menu.id, item.id),
              // The pick sheet stays under the question until it is answered.
              () => setPick(null),
            );
          }}
        />
      )}
      {staffPage.status === 'menu' && dishSheet && (
        <DishSheet
          target={dishSheet}
          restaurantLanguage={staffPage.menu.restaurant.language as Language}
          currencySign={currencySign(staffPage.menu.restaurant.currency)}
          photoProportion={staffPage.menu.imageProportions.dish}
          onClose={() => {
            setDishSheet(null);
            setPick(null);
          }}
          back={
            dishSheet.mode === 'create' && pick
              ? {
                  label: translate('pick.back'),
                  onClick: () => setDishSheet(null),
                }
              : undefined
          }
          actions={
            dishSheet.mode === 'edit' && (
              <SheetActions>
                {menuEdits.takeOutDish && dishSheetCategory && (
                  <SheetActionRow
                    title={translate('removal.takeOutOfCategory', {
                      category: dishSheetCategory.name,
                    })}
                    note={translate('removal.takeOutOfCategoryNote')}
                    buttonLabel={translate('removal.takeOut')}
                    onClick={() =>
                      menuEdits.takeOutDish?.(dishSheetCategory, dishSheet.dish)
                    }
                  />
                )}
              </SheetActions>
            )
          }
          onSaved={() => {
            setDishSheet(null);
            setPick(null);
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
          onClose={() => {
            setCategorySheet(null);
            setPick(null);
          }}
          back={
            categorySheet.mode === 'create' && pick
              ? {
                  label: translate('pick.back'),
                  onClick: () => setCategorySheet(null),
                }
              : undefined
          }
          actions={
            categorySheet.mode === 'edit' && (
              <SheetActions>
                {menuEdits.takeOutCategory && (
                  <SheetActionRow
                    title={translate('removal.takeOutOfMenu')}
                    note={translate('removal.takeOutOfMenuNote')}
                    buttonLabel={translate('removal.takeOut')}
                    onClick={() =>
                      menuEdits.takeOutCategory?.(categorySheet.category)
                    }
                  />
                )}
              </SheetActions>
            )
          }
          onSaved={() => {
            setCategorySheet(null);
            setPick(null);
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
      <ConfirmDialog
        open={confirmation !== null}
        title={confirmation?.title ?? ''}
        description={confirmation?.description ?? ''}
        confirmLabel={confirmation?.confirmLabel ?? ''}
        cancelLabel={translate('confirm.cancel')}
        danger={confirmation?.danger}
        onCancel={() => setConfirmation(null)}
        onConfirm={() => {
          confirmation?.run();
          setConfirmation(null);
        }}
      />
      {notice && <EditNotice kind={notice.kind} text={notice.text} />}
    </>
  );
}

/** The bottom of an item's sheet: the actions that take it out of a place. */
function SheetActions({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 border-t pt-4">{children}</div>;
}
