import { Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../../components/ui/Pagination';
import { TableSkeleton } from '../../components/ui/States';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatDate, formatPrice } from '../../lib/format';
import { ORDER_STATUSES, type AdminListResult, type AdminOrderRow } from '../../lib/adminTypes';

export default function AdminOrdersPage() {
  const { toast } = useToast();
  const [result, setResult] = useState<AdminListResult<AdminOrderRow> | null>(null);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), limit: '15' });
    if (status) params.set('status', status);
    if (q.trim()) params.set('q', q.trim());
    api<AdminListResult<AdminOrderRow>>(`/admin/orders?${params.toString()}`)
      .then(setResult)
      .catch(() => toast('Could not load orders', 'error'));
  }, [status, q, page, toast]);

  useEffect(load, [load]);

  const updateStatus = async (order: AdminOrderRow, newStatus: string) => {
    try {
      await api(`/admin/orders/${order.id}/status`, {
        method: 'PATCH',
        body: { status: newStatus },
      });
      toast(`${order.orderNumber} → ${newStatus}`, 'success');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Orders</h1>
          <p>{result ? `${result.total} orders` : 'Loading…'}</p>
        </div>
      </div>

      <div className="admin-toolbar">
        <div className="header-search" style={{ display: 'flex', width: 'auto' }}>
          <Search size={15} style={{ color: 'var(--text-faint)' }} />
          <input
            placeholder="Order number, name, email…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <select
          className="select"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {!result ? (
        <TableSkeleton rows={8} cols={6} />
      ) : result.items.length === 0 ? (
        <p className="muted">No orders match the current filter.</p>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Placed</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link to={`/admin/orders/${order.id}`} className="order-no">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td>{order.contactName}</td>
                    <td>{order.itemCount}</td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{formatPrice(order.total)}</td>
                    <td className="muted">{formatDate(order.placedAt)}</td>
                    <td>
                      <select
                        className={`status-select status-${order.status}`}
                        value={order.status}
                        onChange={(e) => void updateStatus(order, e.target.value)}
                        aria-label={`Status for ${order.orderNumber}`}
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={result.page} pages={result.pages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
