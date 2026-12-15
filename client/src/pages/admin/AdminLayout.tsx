import { lazy, Suspense } from 'react';
import { NavLink, Route, Routes } from 'react-router-dom';
import {
  BarChart3,
  Boxes,
  FolderTree,
  Inbox,
  Mail,
  MessageSquareText,
  Package,
  ShieldCheck,
  ShoppingCart,
  Star,
  Users,
} from 'lucide-react';
import { TableSkeleton } from '../../components/ui/States';

const DashboardPage = lazy(() => import('./DashboardPage'));
const AdminProductsPage = lazy(() => import('./AdminProductsPage'));
const AdminCategoriesPage = lazy(() => import('./AdminCategoriesPage'));
const AdminInventoryPage = lazy(() => import('./AdminInventoryPage'));
const AdminOrdersPage = lazy(() => import('./AdminOrdersPage'));
const AdminOrderDetailPage = lazy(() => import('./AdminOrderDetailPage'));
const AdminCustomersPage = lazy(() => import('./AdminCustomersPage'));
const AdminReviewsPage = lazy(() => import('./AdminReviewsPage'));
const AdminNewsletterPage = lazy(() => import('./AdminNewsletterPage'));
const AdminMessagesPage = lazy(() => import('./AdminMessagesPage'));

const NAV = [
  { to: '/admin', label: 'Overview', icon: BarChart3, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart, end: false },
  { to: '/admin/products', label: 'Products', icon: Package, end: false },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree, end: false },
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes, end: false },
  { to: '/admin/customers', label: 'Customers', icon: Users, end: false },
  { to: '/admin/reviews', label: 'Reviews', icon: Star, end: false },
  { to: '/admin/newsletter', label: 'Newsletter', icon: Mail, end: false },
  { to: '/admin/messages', label: 'Messages', icon: MessageSquareText, end: false },
];

export default function AdminLayout() {
  return (
    <div className="admin-shell">
      <aside className="admin-side" aria-label="Admin navigation">
        <span className="side-label" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <ShieldCheck size={14} /> Admin
        </span>
        {NAV.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end}>
            <item.icon size={17} />
            {item.label}
          </NavLink>
        ))}
        <span className="side-label">
          <Inbox size={14} /> Store
        </span>
      </aside>

      <main className="admin-main">
        <Suspense fallback={<TableSkeleton />}>
          <Routes>
            <Route index element={<DashboardPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="orders/:id" element={<AdminOrderDetailPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="categories" element={<AdminCategoriesPage />} />
            <Route path="inventory" element={<AdminInventoryPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="reviews" element={<AdminReviewsPage />} />
            <Route path="newsletter" element={<AdminNewsletterPage />} />
            <Route path="messages" element={<AdminMessagesPage />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  );
}
