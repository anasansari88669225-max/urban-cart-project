import { CheckCircle2, Package, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { formatDateTime, formatPrice } from '../lib/format';
import type { OrderDetail } from '../lib/types';

export default function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!orderNumber) return;
    api<OrderDetail>(`/orders/number/${orderNumber}`)
      .then(setOrder)
      .catch(() => setError(true));
  }, [orderNumber]);

  return (
    <div className="container section-tight">
      <div className="confirmation-hero">
        {error ? (
          <>
            <span className="confirm-ico" style={{ background: 'var(--red-100)', color: 'var(--red-600)' }}>
              <Package size={34} />
            </span>
            <h1>Order not found</h1>
            <p className="muted">We could not find order {orderNumber} on your account.</p>
            <Link to="/account/orders" className="btn btn-outline">
              View my orders
            </Link>
          </>
        ) : !order ? (
          <p className="muted">Loading your order…</p>
        ) : (
          <>
            <span className="confirm-ico">
              <CheckCircle2 size={36} />
            </span>
            <h1>Order confirmed — thank you!</h1>
            <p className="muted" style={{ maxWidth: '48ch', margin: '0 auto 1rem' }}>
              Your order <strong className="order-number">{order.orderNumber}</strong> was placed{' '}
              {formatDateTime(order.placedAt)}. We will contact you at{' '}
              <strong>{order.contactEmail}</strong> when it ships.
            </p>
            <div className="card" style={{ maxWidth: 620, margin: '1.75rem auto', textAlign: 'left', padding: '1.5rem' }}>
              {order.items.map((item) => (
                <div key={item.id} className="order-review-line">
                  <span>
                    {item.quantity} × <Link to={`/product/${item.slug}`}>{item.name}</Link>
                  </span>
                  <span>{formatPrice(item.lineTotal)}</span>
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
                <span>Total (cash on delivery)</span>
                <span>{formatPrice(order.total)}</span>
              </div>
              <div className="buy-perks" style={{ marginTop: '1rem' }}>
                <span className="perk">
                  <Truck size={15} /> Delivering to {order.shipping.line1}, {order.shipping.city}{' '}
                  {order.shipping.postalCode}
                </span>
                <span className="perk">
                  <Package size={15} /> Pay {formatPrice(order.total)} in cash when the courier arrives
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/account/orders" className="btn btn-primary">
                View my orders
              </Link>
              <Link to="/shop" className="btn btn-outline">
                Keep shopping
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
