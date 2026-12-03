import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { tablesPageAction } from '@/access/actions';
import { RequireAction } from '@/access/require-action';
import { HomeScreen } from '@/home/home-screen';
import { TablesPage } from '@/tables/tables-page';
import { AdminLayout } from './admin-layout';

/** The admin is served under /admin/ (vite.config.mts `base`), so every path is under it. */
const adminBasePath = '/admin';

/** Every page of the admin, inside the one layout that signs the person in. */
export function AdminRoutes() {
  return (
    <BrowserRouter basename={adminBasePath}>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route index element={<HomeScreen />} />
          <Route
            path="tables"
            element={
              <RequireAction action={tablesPageAction}>
                <TablesPage />
              </RequireAction>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
