import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppDataProvider } from './context/AppDataContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import UploadInvoicePage from './pages/UploadInvoicePage';
import StockPage from './pages/StockPage';
import AskAiPage from './pages/AskAiPage';
import InvoicesPage from './pages/InvoicesPage';

function ProtectedPage({ children }) {
  return (
    <ProtectedRoute>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppDataProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route
              path="/"
              element={
                <ProtectedPage>
                  <UploadInvoicePage />
                </ProtectedPage>
              }
            />
            <Route
              path="/upload"
              element={<Navigate to="/" replace />}
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedPage>
                  <DashboardPage />
                </ProtectedPage>
              }
            />
            <Route
              path="/stock"
              element={
                <ProtectedPage>
                  <StockPage />
                </ProtectedPage>
              }
            />
            <Route
              path="/ask-ai"
              element={
                <ProtectedPage>
                  <AskAiPage />
                </ProtectedPage>
              }
            />
            <Route
              path="/invoices"
              element={
                <ProtectedPage>
                  <InvoicesPage />
                </ProtectedPage>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppDataProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
