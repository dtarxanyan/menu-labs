import type { ApiClient } from '@menu-labs/shared/api';
import type { ReactNode } from 'react';
import { ApiClientContext } from '@/api/api-client-context';

/** A client whose every function is a `vi.fn()`, for a test to answer as it needs. */
export function createFakeApiClient() {
  return {
    auth: {
      signUp: vi.fn<ApiClient['auth']['signUp']>(),
      signIn: vi.fn<ApiClient['auth']['signIn']>(),
      exchange: vi.fn<ApiClient['auth']['exchange']>(),
      getSession: vi.fn<ApiClient['auth']['getSession']>(),
      signOut: vi.fn<ApiClient['auth']['signOut']>(),
    },
    pages: {
      getLinks: vi.fn<ApiClient['pages']['getLinks']>(),
    },
    rbac: {
      getAllowedActions: vi.fn<ApiClient['rbac']['getAllowedActions']>(),
    },
    public: {
      menus: {
        list: vi.fn<ApiClient['public']['menus']['list']>(),
        find: vi.fn<ApiClient['public']['menus']['find']>(),
      },
      spots: {
        current: vi.fn<ApiClient['public']['spots']['current']>(),
      },
    },
    staff: {
      menus: {
        list: vi.fn<ApiClient['staff']['menus']['list']>(),
        find: vi.fn<ApiClient['staff']['menus']['find']>(),
        listDeleted: vi.fn<ApiClient['staff']['menus']['listDeleted']>(),
        getTexts: vi.fn<ApiClient['staff']['menus']['getTexts']>(),
        create: vi.fn<ApiClient['staff']['menus']['create']>(),
        saveTexts: vi.fn<ApiClient['staff']['menus']['saveTexts']>(),
        removeTexts: vi.fn<ApiClient['staff']['menus']['removeTexts']>(),
        move: vi.fn<ApiClient['staff']['menus']['move']>(),
        publish: vi.fn<ApiClient['staff']['menus']['publish']>(),
        unpublish: vi.fn<ApiClient['staff']['menus']['unpublish']>(),
        delete: vi.fn<ApiClient['staff']['menus']['delete']>(),
        restore: vi.fn<ApiClient['staff']['menus']['restore']>(),
      },
      categories: {
        list: vi.fn<ApiClient['staff']['categories']['list']>(),
        listDeleted: vi.fn<ApiClient['staff']['categories']['listDeleted']>(),
        getTexts: vi.fn<ApiClient['staff']['categories']['getTexts']>(),
        create: vi.fn<ApiClient['staff']['categories']['create']>(),
        saveTexts: vi.fn<ApiClient['staff']['categories']['saveTexts']>(),
        removeTexts: vi.fn<ApiClient['staff']['categories']['removeTexts']>(),
        show: vi.fn<ApiClient['staff']['categories']['show']>(),
        hide: vi.fn<ApiClient['staff']['categories']['hide']>(),
        setTimeWindow:
          vi.fn<ApiClient['staff']['categories']['setTimeWindow']>(),
        clearTimeWindow:
          vi.fn<ApiClient['staff']['categories']['clearTimeWindow']>(),
        setImage: vi.fn<ApiClient['staff']['categories']['setImage']>(),
        delete: vi.fn<ApiClient['staff']['categories']['delete']>(),
        restore: vi.fn<ApiClient['staff']['categories']['restore']>(),
      },
      menuCategories: {
        add: vi.fn<ApiClient['staff']['menuCategories']['add']>(),
        remove: vi.fn<ApiClient['staff']['menuCategories']['remove']>(),
        move: vi.fn<ApiClient['staff']['menuCategories']['move']>(),
        show: vi.fn<ApiClient['staff']['menuCategories']['show']>(),
        hide: vi.fn<ApiClient['staff']['menuCategories']['hide']>(),
        setTimeWindow:
          vi.fn<ApiClient['staff']['menuCategories']['setTimeWindow']>(),
        clearTimeWindow:
          vi.fn<ApiClient['staff']['menuCategories']['clearTimeWindow']>(),
      },
      dishes: {
        list: vi.fn<ApiClient['staff']['dishes']['list']>(),
        listDeleted: vi.fn<ApiClient['staff']['dishes']['listDeleted']>(),
        getTexts: vi.fn<ApiClient['staff']['dishes']['getTexts']>(),
        create: vi.fn<ApiClient['staff']['dishes']['create']>(),
        saveTexts: vi.fn<ApiClient['staff']['dishes']['saveTexts']>(),
        removeTexts: vi.fn<ApiClient['staff']['dishes']['removeTexts']>(),
        setPrice: vi.fn<ApiClient['staff']['dishes']['setPrice']>(),
        show: vi.fn<ApiClient['staff']['dishes']['show']>(),
        hide: vi.fn<ApiClient['staff']['dishes']['hide']>(),
        setImage: vi.fn<ApiClient['staff']['dishes']['setImage']>(),
        delete: vi.fn<ApiClient['staff']['dishes']['delete']>(),
        restore: vi.fn<ApiClient['staff']['dishes']['restore']>(),
      },
      categoryDishes: {
        add: vi.fn<ApiClient['staff']['categoryDishes']['add']>(),
        remove: vi.fn<ApiClient['staff']['categoryDishes']['remove']>(),
        move: vi.fn<ApiClient['staff']['categoryDishes']['move']>(),
      },
      images: {
        create: vi.fn<ApiClient['staff']['images']['create']>(),
      },
      restaurant: {
        publish: vi.fn<ApiClient['staff']['restaurant']['publish']>(),
        unpublish: vi.fn<ApiClient['staff']['restaurant']['unpublish']>(),
      },
      spots: {
        list: vi.fn<ApiClient['staff']['spots']['list']>(),
        cards: vi.fn<ApiClient['staff']['spots']['cards']>(),
        create: vi.fn<ApiClient['staff']['spots']['create']>(),
        setMenu: vi.fn<ApiClient['staff']['spots']['setMenu']>(),
        removeMenu: vi.fn<ApiClient['staff']['spots']['removeMenu']>(),
        move: vi.fn<ApiClient['staff']['spots']['move']>(),
        delete: vi.fn<ApiClient['staff']['spots']['delete']>(),
      },
      areas: {
        create: vi.fn<ApiClient['staff']['areas']['create']>(),
        rename: vi.fn<ApiClient['staff']['areas']['rename']>(),
        setMenu: vi.fn<ApiClient['staff']['areas']['setMenu']>(),
        removeMenu: vi.fn<ApiClient['staff']['areas']['removeMenu']>(),
        moveSpots: vi.fn<ApiClient['staff']['areas']['moveSpots']>(),
        delete: vi.fn<ApiClient['staff']['areas']['delete']>(),
      },
    },
  } satisfies ApiClient;
}

export type FakeApiClient = ReturnType<typeof createFakeApiClient>;

/** Hands the fake client to the components inside, through the app's own context. */
export function FakeApiClientProvider({
  apiClient,
  children,
}: {
  apiClient: FakeApiClient;
  children: ReactNode;
}) {
  return (
    <ApiClientContext.Provider value={apiClient}>
      {children}
    </ApiClientContext.Provider>
  );
}
