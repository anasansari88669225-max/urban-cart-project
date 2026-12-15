import { Eye, EyeOff, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Pagination from '../../components/ui/Pagination';
import { TableSkeleton } from '../../components/ui/States';
import Rating from '../../components/product/Rating';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { AdminListResult, AdminReviewRow } from '../../lib/adminTypes';

export default function AdminReviewsPage() {
  const { toast } = useToast();
  const [result, setResult] = useState<AdminListResult<AdminReviewRow> | null>(null);
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    api<AdminListResult<AdminReviewRow>>(`/admin/reviews?page=${page}&limit=15`)
      .then(setResult)
      .catch(() => toast('Could not load reviews', 'error'));
  }, [page, toast]);

  useEffect(load, [load]);

  const setApproval = async (review: AdminReviewRow, approved: boolean) => {
    try {
      await api(`/admin/reviews/${review.id}`, {
        method: 'PATCH',
        body: { isApproved: approved },
      });
      toast(approved ? 'Review published' : 'Review hidden', 'success');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Update failed', 'error');
    }
  };

  const remove = async (review: AdminReviewRow) => {
    if (!window.confirm(`Delete the review of ${review.productName} by ${review.authorName}?`)) return;
    try {
      await api(`/admin/reviews/${review.id}`, { method: 'DELETE' });
      toast('Review deleted', 'success');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Reviews</h1>
          <p>{result ? `${result.total} reviews` : 'Loading…'}</p>
        </div>
      </div>

      {!result ? (
        <TableSkeleton rows={6} cols={4} />
      ) : result.items.length === 0 ? (
        <p className="muted">No reviews yet.</p>
      ) : (
        <>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {result.items.map((review) => (
              <div key={review.id} className="card" style={{ padding: '1.1rem 1.3rem' }}>
                <div className="review-head">
                  <span className="review-avatar">{review.authorName.slice(0, 1).toUpperCase()}</span>
                  <span>
                    <span className="review-author">{review.authorName}</span>
                    <span className="small muted"> on </span>
                    <Link to={`/product/${review.productSlug}`} className="review-author">
                      {review.productName}
                    </Link>
                  </span>
                  <span className="review-date">{formatDate(review.createdAt)}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <Rating value={review.rating} size={13} showValue={false} />
                  {review.title && <strong>{review.title}</strong>}
                  <span className={`badge ${review.isApproved ? 'badge-stock-in' : 'badge-neutral'}`}>
                    {review.isApproved ? 'Published' : 'Hidden'}
                  </span>
                </div>
                <p className="review-body" style={{ marginTop: '0.4rem' }}>{review.body}</p>
                <div className="row-actions" style={{ marginTop: '0.35rem' }}>
                  {review.isApproved ? (
                    <button className="btn btn-outline btn-sm" onClick={() => void setApproval(review, false)}>
                      <EyeOff size={14} /> Hide
                    </button>
                  ) : (
                    <button className="btn btn-primary btn-sm" onClick={() => void setApproval(review, true)}>
                      <Eye size={14} /> Publish
                    </button>
                  )}
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => void remove(review)}
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
          <Pagination page={result.page} pages={result.pages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
