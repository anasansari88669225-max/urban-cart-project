import { ChevronRight, Package } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/ui/States';
import { api } from '../../lib/api';
import { formatDate, formatPrice } from '../../lib/format';
import type { OrderSummaryRow } from '../../lib/types';

export function StatusPill({ status }: { status: string }) {
  return <span className={`status-pill status-${status}`}>{status}</span>;
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<OrderSummaryRow[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    api<OrderSummaryRow[]>('/orders')
      .then(setOrders)
      .catch(() => setError(true));
  }, []);

  if (error) return <EmptyState icon={<Package size={26} />} title="Could not load orders" />;
  if (!orders) return <p className="muted">Loading…</p>;

  if (orders.length === 0) {
    return (
      <EmptyState
        icon={<Package size={28} />}
        title="No orders yet"
        description="When you place an order it will show up here with live status updates."
      />
    );
  }

  return (
    <div>
      {orders.map((order) => (
        <Link key={order.id} to={`/account/orders/${order.id}`} className="order-card" style={{ display: 'grid' }}>
          <div>
            <span className="order-no">{order.orderNumber}</span>
            <div className="small muted">Placed {formatDate(order.placedAt)}</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className="small muted">{order.itemCount} items</span>
            <StatusPill status={order.status} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'space-between' }}>
            <span className="order-total">{formatPrice(order.total)}</span>
            <ChevronRight size={18} className="muted" />
          </div>
        </Link>
      ))}
    </div>
  );
}
