import { Check, MapPin, Plus, Star, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import type { Address } from '../../lib/types';

const EMPTY_FORM = {
  label: 'Home',
  recipientName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'United States',
  isDefault: false,
};

export default function AddressesPage() {
  const { toast } = useToast();
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = () => {
    api<Address[]>('/addresses')
      .then(setAddresses)
      .catch(() => setAddresses([]));
  };

  useEffect(load, []);

  const set = (key: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/addresses', {
        method: 'POST',
        body: { ...form, line2: form.line2 || undefined },
      });
      toast('Address saved', 'success');
      setForm(EMPTY_FORM);
      setShowForm(false);
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save address', 'error');
    } finally {
      setBusy(false);
    }
  };

  const setDefault = async (id: string) => {
    try {
      const data = await api<Address[]>(`/addresses/${id}/default`, { method: 'PATCH' });
      setAddresses(data);
      toast('Default address updated', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update', 'error');
    }
  };

  const remove = async (id: string) => {
    try {
      const data = await api<Address[]>(`/addresses/${id}`, { method: 'DELETE' });
      setAddresses(data);
      toast('Address removed', 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not remove', 'error');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Saved addresses</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setShowForm((v) => !v)}>
          <Plus size={15} /> Add address
        </button>
      </div>

      {showForm && (
        <form className="card" style={{ padding: '1.5rem', marginBottom: '1.25rem' }} onSubmit={save}>
          <div className="form-row">
            <div className="field">
              <label>Label</label>
              <input className="input" value={form.label} onChange={set('label')} placeholder="Home, Office…" />
            </div>
            <div className="field">
              <label>Recipient name</label>
              <input className="input" required value={form.recipientName} onChange={set('recipientName')} />
            </div>
            <div className="field">
              <label>Phone</label>
              <input className="input" required value={form.phone} onChange={set('phone')} />
            </div>
          </div>
          <div className="field">
            <label>Street address</label>
            <input className="input" required value={form.line1} onChange={set('line1')} />
          </div>
          <div className="field">
            <label>Apartment, suite (optional)</label>
            <input className="input" value={form.line2} onChange={set('line2')} />
          </div>
          <div className="form-row">
            <div className="field">
              <label>City</label>
              <input className="input" required value={form.city} onChange={set('city')} />
            </div>
            <div className="field">
              <label>State</label>
              <input className="input" required value={form.state} onChange={set('state')} />
            </div>
            <div className="field">
              <label>Postal code</label>
              <input className="input" required value={form.postalCode} onChange={set('postalCode')} />
            </div>
          </div>
          <div className="field">
            <label>Country</label>
            <input className="input" required value={form.country} onChange={set('country')} />
          </div>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
            />
            Set as default address
          </label>
          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save address'}
            </button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setShowForm(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {addresses === null ? (
        <p className="muted">Loading…</p>
      ) : addresses.length === 0 && !showForm ? (
        <div className="empty-state">
          <span className="empty-icon">
            <MapPin size={26} />
          </span>
          <h3>No saved addresses</h3>
          <p>Add one to speed up checkout.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '1rem' }}>
          {addresses.map((address) => (
            <div key={address.id} className="address-tile">
              {address.isDefault && (
                <span className="badge badge-best default-flag">
                  <Star size={11} /> Default
                </span>
              )}
              <div className="addr-label">{address.label}</div>
              <strong>{address.recipientName}</strong>
              <p className="small muted" style={{ margin: '0.3rem 0 0' }}>
                {address.line1}
                {address.line2 ? `, ${address.line2}` : ''}
                <br />
                {address.city}, {address.state} {address.postalCode}
                <br />
                {address.country} · {address.phone}
              </p>
              <div className="tile-actions">
                {!address.isDefault && (
                  <button className="btn btn-outline btn-sm" onClick={() => void setDefault(address.id)}>
                    <Check size={14} /> Make default
                  </button>
                )}
                <button className="btn btn-danger btn-sm" onClick={() => void remove(address.id)}>
                  <Trash2 size={14} /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
