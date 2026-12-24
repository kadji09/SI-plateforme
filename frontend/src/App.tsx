import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './utils/ThemeContext';
import { DataProvider } from './utils/DataContext';
import { AuthProvider } from './utils/AuthContext';
import PublicLayout from './utils/PublicLayout';
import AdminLayout from './utils/AdminLayout';
import RequireAdmin from './utils/RequireAdmin';

import HomeScreen from './screens/HomeScreen';
import CatalogueScreen from './screens/CatalogueScreen';
import DocumentScreen from './screens/DocumentScreen';
import LoginScreen from './screens/LoginScreen';
import NotFoundScreen from './screens/NotFoundScreen';
import AdminCatalogueScreen from './screens/admin/AdminCatalogueScreen';
import AdminDocumentScreen from './screens/admin/AdminDocumentScreen';
import AdminUsersScreen from './screens/admin/AdminUsersScreen';
import AdminJournalScreen from './screens/admin/AdminJournalScreen';
import AdminProfileScreen from './screens/admin/AdminProfileScreen';

export default function App() {
  return (
    <ThemeProvider>
      <DataProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Espace public */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<HomeScreen />} />
                <Route path="/catalogue" element={<CatalogueScreen />} />
                <Route path="/documents/:id" element={<DocumentScreen />} />
              </Route>

              {/* Administration */}
              <Route path="/admin/connexion" element={<LoginScreen />} />
              <Route
                path="/admin"
                element={
                  <RequireAdmin>
                    <AdminLayout />
                  </RequireAdmin>
                }
              >
                <Route index element={<Navigate to="catalogue" replace />} />
                <Route path="catalogue" element={<AdminCatalogueScreen />} />
                <Route path="documents/nouveau" element={<AdminDocumentScreen />} />
                <Route path="documents/:id" element={<DocumentScreen adminMode />} />
                <Route path="documents/:id/modifier" element={<AdminDocumentScreen />} />
                <Route path="utilisateurs" element={<AdminUsersScreen />} />
                <Route path="profil" element={<AdminProfileScreen />} />
                <Route path="journal" element={<AdminJournalScreen />} />
              </Route>

              <Route path="*" element={<NotFoundScreen />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </DataProvider>
    </ThemeProvider>
  );
}
