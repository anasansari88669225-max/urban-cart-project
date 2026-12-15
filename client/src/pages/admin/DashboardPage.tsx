import {
  AlertTriangle,
  DollarSign,
  Package,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState } from '../../components/ui/States';
import { api } from '../../lib/api';
import { formatDate, formatPrice } from '../../lib/format';
import type { AdminOverview } from '../../lib/adminTypes';

export default function DashboardPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api<AdminOverview>('/admin/overview')
      .then(setOverview)
      .catch(() => setError(true));
  }, []);

  if (error) {
    return <ErrorState title="Could not load statistics" message="The admin API is unreachable." />;
  }
  if (!overview) {
    return <p className="muted">Loading dashboard…</p>;
  }

  const maxRevenue = Math.max(...overview.revenueByDay.map((d) => d.revenue), 1);

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Overview</h1>
          <p>Store performance at a glance.</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="card stat-card">
          <span className="stat-label">
            <DollarSign size={14} /> Revenue
          </span>
          <span className="stat-value">{formatPrice(overview.totalRevenue)}</span>
          <span className="stat-foot">Excludes cancelled orders</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label">
            <ShoppingCart size={14} /> Orders
          </span>
          <span className="stat-value">{overview.totalOrders}</span>
          <span className="stat-foot">{overview.pendingOrders} awaiting fulfilment</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label">
            <TrendingUp size={14} /> Avg. order
          </span>
          <span className="stat-value">
            {formatPrice(overview.averageOrderValue || 0)}
          </span>
          <span className="stat-foot">Across non-cancelled orders</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label">
            <Package size={14} /> Products
          </span>
          <span className="stat-value">{overview.totalProducts}</span>
          <span className="stat-foot">{overview.lowStockCount} low on stock</span>
        </div>
        <div className="card stat-card">
          <span className="stat-label">
            <Users size={14} /> Customers
          </span>
          <span className="stat-value">{overview.totalCustomers}</span>
          <span className="stat-foot">Registered accounts</span>
        </div>
      </div>

      <div className="admin-grid-2">
        <div className="card admin-panel">
          <h2>
            Revenue — last 14 days
            <span className="small muted" style={{ fontWeight: 400 }}>
              {formatPrice(overview.revenueByDay.reduce((sum, d) => sum + d.revenue, 0))}
            </span>
          </h2>
          <div className="revenue-chart" role="img" aria-label="Revenue bar chart for the last 14 days">
            {overview.revenueByDay.map((day) => (
              <div
                key={day.date}
                className={`bar-col ${day.revenue === 0 ? 'zero' : ''}`}
                title={`${day.date}: ${formatPrice(day.revenue)} (${day.orders} orders)`}
              >
                <div className="bar" style={{ height: `${Math.max(3, (day.revenue / maxRevenue) * 100)}%` }} />
                <span className="bar-label">{day.date.slice(8)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card admin-panel">
          <h2>Low stock alerts</h2>
          {overview.lowStockProducts.length === 0 ? (
            <p className="small muted">All products are comfortably stocked.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
              {overview.lowStockProducts.map((product) => (
                <Link
                  key={product.id}
                  to="/admin/inventory"
                  style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.88rem' }}
                >
                  <AlertTriangle size={15} style={{ color: 'var(--amber-700)', flexShrink: 0 }} />
                  <span style={{ flex: 1, minWidth: 0 }}>{product.name}</span>
                  <span
                    className={`badge ${product.stockQuantity === 0 ? 'badge-stock-out' : 'badge-stock-low'}`}
                  >
                    {product.stockQuantity} left
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card admin-panel" style={{ marginTop: '1.25rem' }}>
        <h2>
          Recent orders
          <Link to="/admin/orders" className="small" style={{ fontWeight: 500 }}>
            View all →
          </Link>
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Total</th>
                <th>Placed</th>
              </tr>
            </thead>
            <tbody>
              {overview.recentOrders.map((order) => (
                <tr key={order.id}>
                  <td>
                    <Link to={`/admin/orders/${order.id}`} className="order-no">
                      {order.orderNumber}
                    </Link>
                  </td>
                  <td>{order.customerName}</td>
                  <td>
                    <span className={`status-pill status-${order.status}`}>{order.status}</span>
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                    {formatPrice(order.total)}
                  </td>
                  <td className="muted">{formatDate(order.placedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
