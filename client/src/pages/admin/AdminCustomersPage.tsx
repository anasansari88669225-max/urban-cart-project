import { Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Pagination from '../../components/ui/Pagination';
import { TableSkeleton } from '../../components/ui/States';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatDate, formatPrice } from '../../lib/format';
import type { AdminCustomerRow, AdminListResult } from '../../lib/adminTypes';

export default function AdminCustomersPage() {
  const { toast } = useToast();
  const [result, setResult] = useState<AdminListResult<AdminCustomerRow> | null>(null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    api<AdminListResult<AdminCustomerRow>>(
      `/admin/customers?q=${encodeURIComponent(q)}&page=${page}&limit=15`,
    )
      .then(setResult)
      .catch(() => toast('Could not load customers', 'error'));
  }, [q, page, toast]);

  useEffect(load, [load]);

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Customers</h1>
          <p>{result ? `${result.total} registered accounts` : 'Loading…'}</p>
        </div>
      </div>

      <div className="admin-toolbar">
        <div className="header-search" style={{ display: 'flex', width: 'auto' }}>
          <Search size={15} style={{ color: 'var(--text-faint)' }} />
          <input
            placeholder="Search name or email…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <span className="spacer" />
      </div>

      {!result ? (
        <TableSkeleton rows={8} cols={5} />
      ) : result.items.length === 0 ? (
        <p className="muted">No customers found.</p>
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Email</th>
                  <th>Joined</th>
                  <th>Orders</th>
                  <th style={{ textAlign: 'right' }}>Lifetime value</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((customer) => (
                  <tr key={customer.id}>
                    <td>
                      <strong>{customer.fullName ?? '—'}</strong>
                    </td>
                    <td>{customer.email}</td>
                    <td className="muted">{formatDate(customer.createdAt)}</td>
                    <td>{customer.orderCount}</td>
                    <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                      {formatPrice(customer.totalSpent)}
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
