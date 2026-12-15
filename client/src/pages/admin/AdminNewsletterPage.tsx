import { useCallback, useEffect, useState } from 'react';
import Pagination from '../../components/ui/Pagination';
import { TableSkeleton } from '../../components/ui/States';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { AdminListResult, AdminSubscriberRow } from '../../lib/adminTypes';

export default function AdminNewsletterPage() {
  const { toast } = useToast();
  const [result, setResult] = useState<AdminListResult<AdminSubscriberRow> | null>(null);
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    api<AdminListResult<AdminSubscriberRow>>(`/admin/newsletter?page=${page}&limit=20`)
      .then(setResult)
      .catch(() => toast('Could not load subscribers', 'error'));
  }, [page, toast]);

  useEffect(load, [load]);

  const exportCsv = () => {
    if (!result) return;
    const rows = [['email', 'subscribed_at', 'status']];
    result.items.forEach((s) =>
      rows.push([s.email, s.subscribedAt, s.unsubscribedAt ? 'unsubscribed' : 'active']),
    );
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `urban-cart-subscribers-page-${result.page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Newsletter</h1>
          <p>{result ? `${result.total} subscribers` : 'Loading…'}</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={exportCsv}>
          Export this page as CSV
        </button>
      </div>

      {!result ? (
        <TableSkeleton rows={8} cols={3} />
      ) : result.items.length === 0 ? (
        <p className="muted">No subscribers yet — the homepage signup feeds this list.</p>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Subscribed</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((subscriber) => (
                  <tr key={subscriber.email}>
                    <td>{subscriber.email}</td>
                    <td className="muted">{formatDate(subscriber.subscribedAt)}</td>
                    <td>
                      <span
                        className={`badge ${
                          subscriber.unsubscribedAt ? 'badge-neutral' : 'badge-stock-in'
                        }`}
                      >
                        {subscriber.unsubscribedAt ? 'Unsubscribed' : 'Active'}
                      </span>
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
