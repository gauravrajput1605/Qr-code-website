import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';

import HomePage from './pages/public/HomePage.jsx';
import PublicProductPage from './pages/public/PublicProductPage.jsx';
import NotFoundPage from './pages/public/NotFoundPage.jsx';

import CustomerAuthPage from './pages/customer/CustomerAuthPage.jsx';

import LoginPage from './pages/admin/LoginPage.jsx';
import DashboardPage from './pages/admin/DashboardPage.jsx';
import CompanyProfilePage from './pages/admin/CompanyProfilePage.jsx';
import ProductFormPage from './pages/admin/ProductFormPage.jsx';
import ProductListPage from './pages/admin/ProductListPage.jsx';
import QrManagementPage from './pages/admin/QrManagementPage.jsx';
import ScanAnalyticsPage from './pages/admin/ScanAnalyticsPage.jsx';
import SettingsPage from './pages/admin/SettingsPage.jsx';
import UsersManagementPage from './pages/admin/UsersManagementPage.jsx';

function RequireAdmin({ children }) {
  const { user, loading, isAdmin } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Checking session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }
  if (!isAdmin) {
    return <Navigate to="/customer" replace />;
  }
  return children;
}

function RequireCustomer({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Checking session...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/customer/login" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/product/:publicId" element={<PublicProductPage />} />

          {/* Customer Auth */}
          <Route path="/customer/login" element={<CustomerAuthPage defaultMode="login" />} />
          <Route path="/customer/register" element={<CustomerAuthPage defaultMode="register" />} />

          {/* Customer Portal Routes */}
          <Route
            path="/customer"
            element={
              <RequireCustomer>
                <DashboardPage />
              </RequireCustomer>
            }
          />
          <Route
            path="/customer/companies"
            element={
              <RequireCustomer>
                <CompanyProfilePage />
              </RequireCustomer>
            }
          />
          <Route
            path="/customer/products"
            element={
              <RequireCustomer>
                <ProductListPage />
              </RequireCustomer>
            }
          />
          <Route
            path="/customer/products/new"
            element={
              <RequireCustomer>
                <ProductFormPage />
              </RequireCustomer>
            }
          />
          <Route
            path="/customer/products/:id/edit"
            element={
              <RequireCustomer>
                <ProductFormPage />
              </RequireCustomer>
            }
          />
          <Route
            path="/customer/qr-codes"
            element={
              <RequireCustomer>
                <QrManagementPage />
              </RequireCustomer>
            }
          />
          <Route
            path="/customer/analytics"
            element={
              <RequireCustomer>
                <ScanAnalyticsPage />
              </RequireCustomer>
            }
          />
          <Route
            path="/customer/settings"
            element={
              <RequireCustomer>
                <SettingsPage />
              </RequireCustomer>
            }
          />

          {/* Admin Auth */}
          <Route path="/admin/login" element={<LoginPage />} />

          {/* Protected Admin Routes */}
          <Route
            path="/admin"
            element={
              <RequireAdmin>
                <DashboardPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/companies"
            element={
              <RequireAdmin>
                <CompanyProfilePage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/products"
            element={
              <RequireAdmin>
                <ProductListPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/products/new"
            element={
              <RequireAdmin>
                <ProductFormPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/products/:id/edit"
            element={
              <RequireAdmin>
                <ProductFormPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/qr-codes"
            element={
              <RequireAdmin>
                <QrManagementPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <RequireAdmin>
                <ScanAnalyticsPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/users"
            element={
              <RequireAdmin>
                <UsersManagementPage />
              </RequireAdmin>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <RequireAdmin>
                <SettingsPage />
              </RequireAdmin>
            }
          />

          {/* 404 Catch-all */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
