import { Save, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { TableSkeleton } from '../../components/ui/States';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import type { AdminListResult, AdminProductRow } from '../../lib/adminTypes';

export default function AdminInventoryPage() {
  const { toast } = useToast();
  const [result, setResult] = useState<AdminListResult<AdminProductRow> | null>(null);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [edits, setEdits] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    api<AdminListResult<AdminProductRow>>(`/admin/products?q=${encodeURIComponent(q)}&page=${page}&limit=20`)
      .then(setResult)
      .catch(() => toast('Could not load inventory', 'error'));
  }, [q, page, toast]);

  useEffect(load, [load]);

  const saveStock = async (product: AdminProductRow) => {
    const raw = edits[product.id];
    if (raw === undefined) return;
    const stock = Number(raw);
    if (!Number.isInteger(stock) || stock < 0) {
      toast('Stock must be a non-negative integer', 'error');
      return;
    }
    try {
      await api(`/admin/inventory/${product.id}`, {
        method: 'PATCH',
        body: { stockQuantity: stock },
      });
      toast(`${product.name}: stock set to ${stock}`, 'success');
      setEdits((current) => {
        const next = { ...current };
        delete next[product.id];
        return next;
      });
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Inventory</h1>
          <p>Update stock levels; low-stock items feed the dashboard alerts.</p>
        </div>
      </div>

      <div className="admin-toolbar">
        <div className="header-search" style={{ display: 'flex', width: 'auto' }}>
          <Search size={15} style={{ color: 'var(--text-faint)' }} />
          <input
            placeholder="Search products…"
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
        <TableSkeleton rows={10} cols={4} />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Current stock</th>
                <th>Status</th>
                <th style={{ width: 220 }}>Set stock</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((product) => {
                const edited = edits[product.id];
                return (
                  <tr key={product.id}>
                    <td>
                      <strong>{product.name}</strong>
                      <div className="small muted">{product.brand}</div>
                    </td>
                    <td style={{ fontFamily: 'var(--font-mono)' }}>{product.stockQuantity}</td>
                    <td>
                      <span
                        className={`badge ${
                          product.stockQuantity === 0
                            ? 'badge-stock-out'
                            : product.stockQuantity <= 5
                              ? 'badge-stock-low'
                              : 'badge-stock-in'
                        }`}
                      >
                        {product.stockQuantity === 0
                          ? 'Out of stock'
                          : product.stockQuantity <= 5
                            ? `Low (${product.stockQuantity})`
                            : 'Healthy'}
                      </span>
                    </td>
                    <td>
                      <div className="inline-form">
                        <input
                          className="input"
                          type="number"
                          min="0"
                          value={edited ?? String(product.stockQuantity)}
                          onChange={(e) =>
                            setEdits((current) => ({ ...current, [product.id]: e.target.value }))
                          }
                          aria-label={`New stock for ${product.name}`}
                        />
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() => void saveStock(product)}
                          disabled={edited === undefined || edited === ''}
                        >
                          <Save size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
