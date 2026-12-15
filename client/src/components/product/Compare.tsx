import { Check, Scale, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCompare } from '../../context/CompareContext';
import { formatPrice } from '../../lib/format';
import Modal from '../ui/Modal';

export function CompareTray() {
  const { products, ids, remove, openModal, clear } = useCompare();
  if (ids.length === 0) return null;

  return (
    <div className="compare-tray" role="region" aria-label="Compare tray">
      <Scale size={17} />
      <span className="small" style={{ whiteSpace: 'nowrap' }}>
        {ids.length}/4
      </span>
      <div className="compare-items">
        {products.map((p) => (
          <span className="compare-chip" key={p.id} title={p.name}>
            {p.imageUrl ? (
              <img
              src={p.imageUrl}
              alt={p.name}
              width="44"
              height="44"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            ) : null}
            <button onClick={() => remove(p.id)} aria-label={`Remove ${p.name} from compare`}>
              <X size={9} />
            </button>
          </span>
        ))}
      </div>
      <button className="btn btn-accent btn-sm" onClick={openModal} disabled={ids.length < 2}>
        Compare
      </button>
      <button className="icon-btn" style={{ color: 'var(--paper-50)' }} onClick={clear} aria-label="Clear compare">
        <X size={16} />
      </button>
    </div>
  );
}

export function CompareModal() {
  const { modalOpen, closeModal, products, remove } = useCompare();
  if (!modalOpen || products.length < 2) return null;

  const specLabels = Array.from(
    new Set(products.flatMap((p) => (p.specs ?? []).map((s) => s.label))),
  );
  const specValue = (product: (typeof products)[number], label: string) =>
    product.specs?.find((s) => s.label === label)?.value ?? '—';

  return (
    <Modal title="Compare products" onClose={closeModal}>
      <div className="table-wrap compare-table-wrap">
        <table className="data-table compare-table">
          <thead>
            <tr>
              <th>Specification</th>
              {products.map((p) => (
                <th key={p.id} className="compare-product-head">
                  <img
                    src={p.imageUrl ?? ''}
                    alt={p.name}
                    className="compare-thumb"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                  <Link to={`/product/${p.slug}`} className="product-name-link" onClick={closeModal}>
                    {p.name}
                  </Link>
                  <div className="small muted">{p.brand}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Price</td>
              {products.map((p) => (
                <td key={p.id}>
                  <span className="price-current" style={{ fontSize: '0.95rem' }}>
                    {formatPrice(p.price)}
                  </span>
                  {p.basePrice > p.price && (
                    <span className="price-was" style={{ marginLeft: 8 }}>
                      {formatPrice(p.basePrice)}
                    </span>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td>Rating</td>
              {products.map((p) => (
                <td key={p.id}>
                  {p.rating.toFixed(1)} ★ ({p.reviewCount})
                </td>
              ))}
            </tr>
            <tr>
              <td>Availability</td>
              {products.map((p) => (
                <td key={p.id}>
                  {p.inStock ? (
                    <span className="badge badge-stock-in">
                      <Check size={11} /> In stock ({p.stockQuantity})
                    </span>
                  ) : (
                    <span className="badge badge-stock-out">Out of stock</span>
                  )}
                </td>
              ))}
            </tr>
            <tr>
              <td>Category</td>
              {products.map((p) => (
                <td key={p.id}>{p.categoryName}</td>
              ))}
            </tr>
            {specLabels.map((label) => (
              <tr key={label}>
                <td>{label}</td>
                {products.map((p) => (
                  <td key={p.id}>{specValue(p, label)}</td>
                ))}
              </tr>
            ))}
            <tr>
              <td />
              {products.map((p) => (
                <td key={p.id}>
                  <button className="btn btn-outline btn-sm" onClick={() => remove(p.id)}>
                    Remove
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </Modal>
  );
}
