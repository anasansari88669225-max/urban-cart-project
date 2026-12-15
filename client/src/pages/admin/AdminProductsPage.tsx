import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import { TableSkeleton } from '../../components/ui/States';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatPrice, slugify } from '../../lib/format';
import type { AdminListResult, AdminProductRow } from '../../lib/adminTypes';
import type { Category } from '../../lib/types';

interface ProductForm {
  name: string;
  slug: string;
  brand: string;
  description: string;
  categoryId: string;
  basePrice: string;
  discountPercentage: string;
  isActive: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  specs: { label: string; value: string }[];
  tags: string;
  images: string;
  stockQuantity: string;
  lowStockThreshold: string;
}

const EMPTY_FORM: ProductForm = {
  name: '',
  slug: '',
  brand: '',
  description: '',
  categoryId: '',
  basePrice: '',
  discountPercentage: '0',
  isActive: true,
  isFeatured: false,
  isTrending: false,
  isBestSeller: false,
  isNewArrival: false,
  specs: [{ label: '', value: '' }],
  tags: '',
  images: '',
  stockQuantity: '0',
  lowStockThreshold: '5',
};

export default function AdminProductsPage() {
  const { toast } = useToast();
  const [result, setResult] = useState<AdminListResult<AdminProductRow> | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminProductRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(() => {
    api<AdminListResult<AdminProductRow>>(`/admin/products?q=${encodeURIComponent(q)}&page=${page}&limit=12`)
      .then(setResult)
      .catch(() => toast('Could not load products', 'error'));
  }, [q, page, toast]);

  useEffect(load, [load]);

  useEffect(() => {
    api<Category[]>('/admin/categories').then(setCategories).catch(() => {});
  }, []);

  const startCreate = () => {
    setForm({ ...EMPTY_FORM, categoryId: categories[0]?.id ?? '' });
    setEditing(null);
    setCreating(true);
    setFormError('');
  };

  const startEdit = (product: AdminProductRow) => {
    // Load full product from the public endpoint to get specs and images.
    api<{ description: string; specs: { label: string; value: string }[]; images: { url: string }[] }>(
      `/products/${product.slug}`,
    )
      .then((detail) => {
        setForm({
          name: product.name,
          slug: product.slug,
          brand: product.brand,
          description: detail.description ?? '',
          categoryId: categories.find((c) => c.slug === product.categorySlug)?.id ?? categories[0]?.id ?? '',
          basePrice: String(product.basePrice),
          discountPercentage: String(product.discountPercentage),
          isActive: product.isActive,
          isFeatured: product.isFeatured,
          isTrending: product.isTrending,
          isBestSeller: product.isBestSeller,
          isNewArrival: product.isNewArrival,
          specs: detail.specs.length > 0 ? detail.specs : [{ label: '', value: '' }],
          tags: product.tags.join(', '),
          images: detail.images.map((i) => i.url).join('\n'),
          stockQuantity: String(product.stockQuantity),
          lowStockThreshold: '5',
        });
        setEditing(product);
        setCreating(true);
        setFormError('');
      })
      .catch(() => toast('Could not load product details', 'error'));
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || slugify(form.name),
      brand: form.brand.trim(),
      description: form.description.trim(),
      categoryId: form.categoryId,
      basePrice: Number(form.basePrice),
      discountPercentage: Number(form.discountPercentage) || 0,
      isActive: form.isActive,
      isFeatured: form.isFeatured,
      isTrending: form.isTrending,
      isBestSeller: form.isBestSeller,
      isNewArrival: form.isNewArrival,
      specs: form.specs.filter((s) => s.label.trim() && s.value.trim()),
      tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      images: form.images.split('\n').map((i) => i.trim()).filter(Boolean).map((url) => ({ url })),
      stockQuantity: Number(form.stockQuantity) || 0,
      lowStockThreshold: Number(form.lowStockThreshold) || 5,
    };
    if (payload.images.length === 0) {
      setFormError('At least one image URL is required.');
      setSaving(false);
      return;
    }
    if (payload.description.length < 10) {
      setFormError('Description must be at least 10 characters.');
      setSaving(false);
      return;
    }
    try {
      if (editing) {
        await api(`/admin/products/${editing.id}`, { method: 'PUT', body: payload });
        toast('Product updated', 'success');
      } else {
        await api('/admin/products', { method: 'POST', body: payload });
        toast('Product created', 'success');
      }
      setCreating(false);
      load();
    } catch (err) {
      const details = (err as { details?: { path: string; message: string }[] }).details;
      setFormError(
        details ? details.map((d) => `${d.path}: ${d.message}`).join(' · ') : err instanceof Error ? err.message : 'Save failed',
      );
    } finally {
      setSaving(false);
    }
  };

  const remove = async (product: AdminProductRow) => {
    if (!window.confirm(`Delete “${product.name}”? Order history keeps its snapshot.`)) return;
    try {
      await api(`/admin/products/${product.id}`, { method: 'DELETE' });
      toast('Product deleted', 'success');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const set = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Products</h1>
          <p>{result ? `${result.total} products in the catalog` : 'Loading…'}</p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={startCreate}>
          <Plus size={15} /> New product
        </button>
      </div>

      <div className="admin-toolbar">
        <div className="header-search" style={{ display: 'flex', width: 'auto' }}>
          <Search size={15} style={{ color: 'var(--text-faint)' }} />
          <input
            placeholder="Search name, brand, slug…"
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
        <TableSkeleton rows={8} cols={6} />
      ) : (
        <>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th style={{ width: 110 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                        {product.imageUrl ? (
                          <img className="product-thumb" src={product.imageUrl} alt="" width="44" height="44" />
                        ) : null}
                        <span>
                          <strong>{product.name}</strong>
                          <div className="small muted">{product.brand} · {product.slug}</div>
                        </span>
                      </span>
                    </td>
                    <td>{product.categoryName}</td>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>{formatPrice(product.price)}</span>
                      {product.discountPercentage > 0 && (
                        <div className="small muted">was {formatPrice(product.basePrice)}</div>
                      )}
                    </td>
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
                        {product.stockQuantity}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${product.isActive ? 'badge-stock-in' : 'badge-neutral'}`}>
                        {product.isActive ? 'Active' : 'Hidden'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={() => startEdit(product)} aria-label={`Edit ${product.name}`}>
                          <Pencil size={15} />
                        </button>
                        <button className="icon-btn" style={{ width: 32, height: 32, color: 'var(--red-600)' }} onClick={() => void remove(product)} aria-label={`Delete ${product.name}`}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={result.page} pages={result.pages} onChange={setPage} />
        </>
      )}

      {creating && (
        <Modal title={editing ? `Edit — ${editing.name}` : 'New product'} onClose={() => setCreating(false)}>
          <form onSubmit={save}>
            {formError && <div className="admin-form-banner error">{formError}</div>}

            <div className="form-row">
              <div className="field">
                <label>Name</label>
                <input className="input" required value={form.name} onChange={(e) => set('name', e.target.value)} />
              </div>
              <div className="field">
                <label>Slug</label>
                <input
                  className="input"
                  required
                  value={form.slug}
                  placeholder="auto from name"
                  onChange={(e) => set('slug', e.target.value)}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="field">
                <label>Brand</label>
                <input className="input" required value={form.brand} onChange={(e) => set('brand', e.target.value)} />
              </div>
              <div className="field">
                <label>Category</label>
                <select className="select" required value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field">
              <label>Description</label>
              <textarea className="textarea" required rows={4} minLength={10} value={form.description} onChange={(e) => set('description', e.target.value)} />
            </div>
            <div className="form-row">
              <div className="field">
                <label>Base price (USD)</label>
                <input className="input" required type="number" min="0.01" step="0.01" value={form.basePrice} onChange={(e) => set('basePrice', e.target.value)} />
              </div>
              <div className="field">
                <label>Discount %</label>
                <input className="input" type="number" min="0" max="95" step="1" value={form.discountPercentage} onChange={(e) => set('discountPercentage', e.target.value)} />
              </div>
              <div className="field">
                <label>Stock</label>
                <input className="input" required type="number" min="0" value={form.stockQuantity} onChange={(e) => set('stockQuantity', e.target.value)} />
              </div>
              <div className="field">
                <label>Low-stock alert</label>
                <input className="input" type="number" min="0" value={form.lowStockThreshold} onChange={(e) => set('lowStockThreshold', e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label>Tags (comma-separated)</label>
              <input className="input" value={form.tags} placeholder="headphones, wireless, anc" onChange={(e) => set('tags', e.target.value)} />
            </div>

            <div className="field">
              <label>Image URLs (one per line — the first is the product card image)</label>
              <textarea
                className="textarea"
                required
                rows={3}
                value={form.images}
                placeholder={'/images/products/example-1.jpg\nhttps://…'}
                onChange={(e) => set('images', e.target.value)}
              />
            </div>

            <div className="field">
              <label>Specifications</label>
              <div className="specs-editor">
                {form.specs.map((spec, i) => (
                  <div key={i} className="spec-row">
                    <input
                      className="input"
                      placeholder="Label (e.g. Battery)"
                      value={spec.label}
                      onChange={(e) =>
                        set('specs', form.specs.map((s, si) => (si === i ? { ...s, label: e.target.value } : s)))
                      }
                    />
                    <input
                      className="input"
                      placeholder="Value (e.g. 40 hours)"
                      value={spec.value}
                      onChange={(e) =>
                        set('specs', form.specs.map((s, si) => (si === i ? { ...s, value: e.target.value } : s)))
                      }
                    />
                    <button
                      type="button"
                      className="remove-spec"
                      onClick={() => set('specs', form.specs.filter((_, si) => si !== i))}
                      aria-label="Remove specification"
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => set('specs', [...form.specs, { label: '', value: '' }])}
                >
                  <Plus size={14} /> Add spec
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap', margin: '0.75rem 0 1rem' }}>
              {(
                [
                  ['isActive', 'Active (visible)'],
                  ['isFeatured', 'Featured'],
                  ['isTrending', 'Trending'],
                  ['isBestSeller', 'Best seller'],
                  ['isNewArrival', 'New arrival'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="checkbox-row" style={{ padding: 0 }}>
                  <input type="checkbox" checked={form[key]} onChange={(e) => set(key, e.target.checked)} />
                  {label}
                </label>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving…' : editing ? 'Save changes' : 'Create product'}
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => setCreating(false)}>
                Cancel
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
