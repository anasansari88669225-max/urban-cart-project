import { ArrowLeft, Package } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState } from '../../components/ui/States';
import { api } from '../../lib/api';
import { formatDateTime, formatPrice } from '../../lib/format';
import type { OrderDetail } from '../../lib/types';
import { StatusPill } from './OrdersPage';

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!id) return;
    api<OrderDetail>(`/orders/${id}`)
      .then(setOrder)
      .catch(() => setError(true));
  }, [id]);

  if (error)
    return (
      <EmptyState
        icon={<Package size={26} />}
        title="Order not found"
        description="This order does not exist or belongs to another account."
      />
    );
  if (!order) return <p className="muted">Loading…</p>;

  return (
    <div>
      <Link to="/account/orders" className="btn btn-ghost btn-sm" style={{ marginBottom: '1.25rem' }}>
        <ArrowLeft size={15} /> All orders
      </Link>

      <div className="card" style={{ padding: '1.5rem 1.75rem', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
          <div>
            <div className="order-no" style={{ fontSize: '1.05rem' }}>{order.orderNumber}</div>
            <div className="small muted">Placed {formatDateTime(order.placedAt)}</div>
          </div>
          <StatusPill status={order.status} />
        </div>
      </div>

      <div className="card" style={{ padding: '1.5rem 1.75rem', marginBottom: '1.25rem' }}>
        <h3 style={{ fontSize: '1rem' }}>Items</h3>
        {order.items.map((item) => (
          <div key={item.id} className="order-review-line">
            <span>
              {item.quantity} ×{' '}
              {item.productId ? (
                <Link to={`/product/${item.slug}`}>{item.name}</Link>
              ) : (
                item.name
              )}
            </span>
            <span>
              {formatPrice(item.unitPrice)} · <strong>{formatPrice(item.lineTotal)}</strong>
            </span>
          </div>
        ))}
        <hr />
        <div className="summary-row">
          <span>Subtotal</span>
          <span>{formatPrice(order.subtotal)}</span>
        </div>
        <div className="summary-row">
          <span>Shipping</span>
          <span>{order.shippingFee === 0 ? 'Free' : formatPrice(order.shippingFee)}</span>
        </div>
        <div className="summary-row total">
          <span>Total — cash on delivery</span>
          <span>{formatPrice(order.total)}</span>
        </div>
      </div>

      <div className="card" style={{ padding: '1.5rem 1.75rem' }}>
        <h3 style={{ fontSize: '1rem' }}>Delivery</h3>
        <p className="small" style={{ marginBottom: 0 }}>
          <strong>{order.contactName}</strong> · {order.contactPhone}
          <br />
          {order.shipping.line1}
          {order.shipping.line2 ? <>, {order.shipping.line2}</> : ''}
          <br />
          {order.shipping.city}, {order.shipping.state} {order.shipping.postalCode}
          <br />
          {order.shipping.country}
        </p>
        {order.notes && (
          <p className="small muted" style={{ marginTop: '0.75rem' }}>
            Notes: {order.notes}
          </p>
        )}
      </div>
    </div>
  );
}
