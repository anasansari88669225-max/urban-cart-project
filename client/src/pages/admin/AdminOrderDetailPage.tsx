import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorState } from '../../components/ui/States';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatDateTime, formatPrice } from '../../lib/format';
import { ORDER_STATUSES } from '../../lib/adminTypes';
import type { OrderDetail } from '../../lib/types';

export default function AdminOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [order, setOrder] = useState<(OrderDetail & { customerEmail: string | null }) | null>(null);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    api<OrderDetail & { customerEmail: string | null }>(`/admin/orders/${id}`)
      .then(setOrder)
      .catch(() => setError(true));
  }, [id]);

  const updateStatus = async (status: string) => {
    if (!order) return;
    setSaving(true);
    try {
      await api(`/admin/orders/${order.id}/status`, { method: 'PATCH', body: { status } });
      setOrder({ ...order, status });
      toast(`${order.orderNumber} → ${status}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (error) return <ErrorState title="Order not found" />;
  if (!order) return <p className="muted">Loading…</p>;

  return (
    <div>
      <button className="btn btn-ghost btn-sm" style={{ marginBottom: '1rem' }} onClick={() => navigate('/admin/orders')}>
        <ArrowLeft size={15} /> All orders
      </button>

      <div className="admin-grid-2">
        <div>
          <div className="card admin-panel">
            <h2>
              {order.orderNumber}
              <span className={`status-pill status-${order.status}`}>{order.status}</span>
            </h2>
            <p className="small muted" style={{ marginTop: 0 }}>
              Placed {formatDateTime(order.placedAt)} · Payment: cash on delivery
            </p>

            <div className="table-wrap" style={{ marginBottom: 0 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Qty</th>
                    <th>Unit</th>
                    <th style={{ textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.name}</td>
                      <td>{item.quantity}</td>
                      <td>{formatPrice(item.unitPrice)}</td>
                      <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                        {formatPrice(item.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ padding: '1rem 0.25rem 0' }}>
              <div className="summary-row">
                <span>Subtotal</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              <div className="summary-row">
                <span>Shipping</span>
                <span>{order.shippingFee === 0 ? 'Free' : formatPrice(order.shippingFee)}</span>
              </div>
              <div className="summary-row total">
                <span>Total</span>
                <span>{formatPrice(order.total)}</span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="card admin-panel" style={{ marginBottom: '1rem' }}>
            <h2>Customer</h2>
            <p className="small" style={{ marginBottom: 0 }}>
              <strong>{order.contactName}</strong>
              <br />
              {order.customerEmail && (
                <>
                  {order.customerEmail}
                  <br />
                </>
              )}
              {order.contactEmail}
              <br />
              {order.contactPhone}
            </p>
            <h2 style={{ marginTop: '1.5rem' }}>Ship to</h2>
            <p className="small" style={{ marginBottom: 0 }}>
              {order.shipping.line1}
              {order.shipping.line2 ? <>, {order.shipping.line2}</> : ''}
              <br />
              {order.shipping.city}, {order.shipping.state} {order.shipping.postalCode}
              <br />
              {order.shipping.country}
            </p>
            {order.notes && (
              <>
                <h2 style={{ marginTop: '1.5rem' }}>Notes</h2>
                <p className="small muted">{order.notes}</p>
              </>
            )}
          </div>

          <div className="card admin-panel">
            <h2>Update status</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {ORDER_STATUSES.map((status) => (
                <button
                  key={status}
                  className={`btn btn-sm ${order.status === status ? 'btn-primary' : 'btn-outline'}`}
                  disabled={saving || order.status === status}
                  onClick={() => void updateStatus(status)}
                >
                  {status}
                </button>
              ))}
            </div>
            {order.status === 'cancelled' && (
              <p className="small muted" style={{ marginTop: '0.75rem' }}>
                This order is cancelled — stock was already decremented when placed;
                restock manually via <Link to="/admin/inventory">Inventory</Link> if needed.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
