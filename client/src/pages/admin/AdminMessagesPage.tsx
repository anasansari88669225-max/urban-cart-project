import { Archive, Inbox, MailOpen } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Pagination from '../../components/ui/Pagination';
import { TableSkeleton } from '../../components/ui/States';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import type { AdminListResult, AdminMessageRow } from '../../lib/adminTypes';

export default function AdminMessagesPage() {
  const { toast } = useToast();
  const [result, setResult] = useState<AdminListResult<AdminMessageRow> | null>(null);
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    api<AdminListResult<AdminMessageRow>>(`/admin/contact-messages?page=${page}&limit=15`)
      .then(setResult)
      .catch(() => toast('Could not load messages', 'error'));
  }, [page, toast]);

  useEffect(load, [load]);

  const setStatus = async (message: AdminMessageRow, status: string) => {
    try {
      await api(`/admin/contact-messages/${message.id}`, {
        method: 'PATCH',
        body: { status },
      });
      toast(`Marked as ${status}`, 'success');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Messages</h1>
          <p>{result ? `${result.total} contact form messages` : 'Loading…'}</p>
        </div>
      </div>

      {!result ? (
        <TableSkeleton rows={5} cols={3} />
      ) : result.items.length === 0 ? (
        <p className="muted">No messages yet — the contact form feeds this inbox.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {result.items.map((message) => (
            <div key={message.id} className="card" style={{ padding: '1.1rem 1.3rem' }}>
              <div className="review-head">
                <span className="review-avatar">{message.name.slice(0, 1).toUpperCase()}</span>
                <span>
                  <span className="review-author">{message.name}</span>
                  <span className="small muted"> · {message.email}</span>
                </span>
                <span className={`badge ${
                  message.status === 'new'
                    ? 'badge-trend'
                    : message.status === 'read'
                      ? 'badge-neutral'
                      : 'badge-stock-out'
                }`}>
                  {message.status}
                </span>
                <span className="review-date">{formatDateTime(message.createdAt)}</span>
              </div>
              <strong style={{ display: 'block', marginTop: '0.4rem' }}>{message.subject}</strong>
              <p className="review-body" style={{ marginTop: '0.35rem' }}>{message.message}</p>
              <div className="row-actions" style={{ marginTop: '0.35rem' }}>
                {message.status === 'new' && (
                  <button className="btn btn-outline btn-sm" onClick={() => void setStatus(message, 'read')}>
                    <MailOpen size={14} /> Mark read
                  </button>
                )}
                {message.status !== 'archived' && (
                  <button className="btn btn-ghost btn-sm" onClick={() => void setStatus(message, 'archived')}>
                    <Archive size={14} /> Archive
                  </button>
                )}
                {message.status === 'archived' && (
                  <button className="btn btn-ghost btn-sm" onClick={() => void setStatus(message, 'new')}>
                    <Inbox size={14} /> Restore
                  </button>
                )}
              </div>
            </div>
          ))}
          {result.pages > 1 && (
            <Pagination page={result.page} pages={result.pages} onChange={setPage} />
          )}
        </div>
      )}
    </div>
  );
}
