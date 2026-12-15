import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import { CompareModal, CompareTray } from './components/product/Compare';
import AssistantWidget from './components/ai/AssistantWidget';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { CompareProvider } from './context/CompareContext';
import { ToastProvider } from './context/ToastContext';
import { WishlistProvider } from './context/WishlistContext';
import { useAuth } from './context/AuthContext';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import ProductPage from './pages/ProductPage';
import CartPage from './pages/CartPage';
import NotFoundPage from './pages/NotFoundPage';

const CheckoutPage = lazy(() => import('./pages/CheckoutPage'));
const OrderConfirmationPage = lazy(() => import('./pages/OrderConfirmationPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const AccountLayout = lazy(() => import('./pages/account/AccountLayout'));
const ProfilePage = lazy(() => import('./pages/account/ProfilePage'));
const OrdersPage = lazy(() => import('./pages/account/OrdersPage'));
const OrderDetailPage = lazy(() => import('./pages/account/OrderDetailPage'));
const WishlistPage = lazy(() => import('./pages/account/WishlistPage'));
const AddressesPage = lazy(() => import('./pages/account/AddressesPage'));
const AboutPage = lazy(() => import('./pages/info/AboutPage'));
const ContactPage = lazy(() => import('./pages/info/ContactPage'));
const FaqPage = lazy(() => import('./pages/info/FaqPage'));
const PolicyPage = lazy(() => import('./pages/info/PolicyPage'));
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));

function PageFallback() {
  return (
    <div className="container section" style={{ display: 'grid', placeItems: 'center', minHeight: '40vh' }}>
      <div className="skeleton" style={{ width: 220, height: 20 }} />
    </div>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return <PageFallback />;
  if (!session) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { profile, loading } = useAuth();
  if (loading) return <PageFallback />;
  if (!profile) return <Navigate to="/login" replace />;
  if (!profile.isAdmin) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <CartProvider>
          <WishlistProvider>
            <CompareProvider>
              <div className="app-shell">
                <Header />
                <main className="app-main">
                  <Suspense fallback={<PageFallback />}>
                    <Routes>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/shop" element={<ShopPage />} />
                      <Route path="/product/:slug" element={<ProductPage />} />
                      <Route path="/cart" element={<CartPage />} />
                      <Route
                        path="/checkout"
                        element={
                          <RequireAuth>
                            <CheckoutPage />
                          </RequireAuth>
                        }
                      />
                      <Route
                        path="/order-confirmation/:orderNumber"
                        element={
                          <RequireAuth>
                            <OrderConfirmationPage />
                          </RequireAuth>
                        }
                      />
                      <Route path="/login" element={<LoginPage />} />
                      <Route path="/register" element={<RegisterPage />} />

                      <Route
                        path="/account"
                        element={
                          <RequireAuth>
                            <AccountLayout />
                          </RequireAuth>
                        }
                      >
                        <Route index element={<ProfilePage />} />
                        <Route path="orders" element={<OrdersPage />} />
                        <Route path="orders/:id" element={<OrderDetailPage />} />
                        <Route path="wishlist" element={<WishlistPage />} />
                        <Route path="addresses" element={<AddressesPage />} />
                      </Route>

                      <Route path="/about" element={<AboutPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route path="/faq" element={<FaqPage />} />
                      <Route path="/shipping-policy" element={<PolicyPage page="shipping" />} />
                      <Route path="/return-policy" element={<PolicyPage page="returns" />} />
                      <Route path="/privacy-policy" element={<PolicyPage page="privacy" />} />
                      <Route path="/terms" element={<PolicyPage page="terms" />} />

                      <Route
                        path="/admin/*"
                        element={
                          <RequireAdmin>
                            <AdminLayout />
                          </RequireAdmin>
                        }
                      />

                      <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                  </Suspense>
                </main>
                <Footer />
                <CompareTray />
                <CompareModal />
                <AssistantWidget />
              </div>
            </CompareProvider>
          </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
