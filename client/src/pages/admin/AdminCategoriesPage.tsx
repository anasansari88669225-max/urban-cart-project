import { Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { slugify } from '../../lib/format';
import type { AdminCategory } from '../../lib/adminTypes';

interface CategoryForm {
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  position: string;
}

const EMPTY: CategoryForm = { name: '', slug: '', description: '', imageUrl: '', position: '0' };

export default function AdminCategoriesPage() {
  const { toast } = useToast();
  const [categories, setCategories] = useState<AdminCategory[] | null>(null);
  const [form, setForm] = useState<CategoryForm>(EMPTY);
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<AdminCategory[]>('/admin/categories').then(setCategories).catch(() => toast('Could not load categories', 'error'));
  }, [toast]);

  useEffect(load, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || slugify(form.name),
      description: form.description.trim() || undefined,
      imageUrl: form.imageUrl.trim() || undefined,
      position: Number(form.position) || 0,
    };
    try {
      if (editing) {
        await api(`/admin/categories/${editing.id}`, { method: 'PUT', body: payload });
        toast('Category updated', 'success');
      } else {
        await api('/admin/categories', { method: 'POST', body: payload });
        toast('Category created', 'success');
      }
      setForm(EMPTY);
      setEditing(null);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (category: AdminCategory) => {
    if (!window.confirm(`Delete category “${category.name}”?`)) return;
    try {
      await api(`/admin/categories/${category.id}`, { method: 'DELETE' });
      toast('Category deleted', 'success');
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const startEdit = (category: AdminCategory) => {
    setEditing(category);
    setForm({
      name: category.name,
      slug: category.slug,
      description: category.description ?? '',
      imageUrl: category.imageUrl ?? '',
      position: String(category.position),
    });
  };

  return (
    <div>
      <div className="admin-page-head">
        <div>
          <h1>Categories</h1>
          <p>Organize the catalog your customers browse.</p>
        </div>
      </div>

      <div className="admin-grid-2">
        <div>
          {!categories ? (
            <p className="muted">Loading…</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Slug</th>
                    <th>Products</th>
                    <th style={{ width: 120 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((category) => (
                    <tr key={category.id}>
                      <td>
                        <strong>{category.name}</strong>
                        {category.description && (
                          <div className="small muted" style={{ maxWidth: 280 }}>{category.description}</div>
                        )}
                      </td>
                      <td className="muted">{category.slug}</td>
                      <td>{category.productCount}</td>
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-outline btn-sm" onClick={() => startEdit(category)}>
                            Edit
                          </button>
                          <button
                            className="icon-btn"
                            style={{ width: 32, height: 32, color: 'var(--red-600)' }}
                            onClick={() => void remove(category)}
                            aria-label={`Delete ${category.name}`}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <form className="card admin-panel" onSubmit={save}>
          <h2>{editing ? `Edit — ${editing.name}` : 'New category'}</h2>
          <div className="field">
            <label>Name</label>
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="Audio & Sound"
            />
          </div>
          <div className="field">
            <label>Slug</label>
            <input
              className="input"
              required
              value={form.slug}
              placeholder="auto from name"
              onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Description</label>
            <textarea
              className="textarea"
              rows={2}
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Image URL</label>
            <input
              className="input"
              value={form.imageUrl}
              placeholder="/images/categories/audio.jpg"
              onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
            />
          </div>
          <div className="field">
            <label>Sort position</label>
            <input
              className="input"
              type="number"
              min="0"
              value={form.position}
              onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))}
            />
          </div>
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
              <Plus size={14} /> {busy ? 'Saving…' : editing ? 'Save changes' : 'Create'}
            </button>
            {editing && (
              <button
                className="btn btn-ghost btn-sm"
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm(EMPTY);
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
