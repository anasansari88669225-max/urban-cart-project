import { Banknote, Check, Package, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatPrice, shippingFeeFor } from '../lib/format';
import type { Address, PlacedOrder } from '../lib/types';

interface CheckoutForm {
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  line1: string;
  line2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  notes: string;
}

export default function CheckoutPage() {
  const { items, subtotal, refresh } = useCart();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddress, setSelectedAddress] = useState<string>('new');
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState<CheckoutForm>({
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'United States',
    notes: '',
  });

  useEffect(() => {
    api<Address[]>('/addresses')
      .then((data) => {
        setAddresses(data);
        if (data.length > 0 && data.some((a) => a.isDefault)) {
          const defaultAddress = data.find((a) => a.isDefault)!;
          setSelectedAddress(defaultAddress.id);
          applyAddress(defaultAddress);
        }
      })
      .catch(() => setAddresses([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyAddress = (address: Address) => {
    setForm((f) => ({
      ...f,
      contactName: address.recipientName,
      contactPhone: address.phone,
      line1: address.line1,
      line2: address.line2 ?? '',
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
    }));
  };

  const set = (key: keyof CheckoutForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const shippingFee = shippingFeeFor(subtotal);
  const total = subtotal + shippingFee;
  const availableItems = items.filter((item) => item.available);

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (placing || availableItems.length === 0) return;
    setPlacing(true);
    setError('');
    try {
      const order = await api<PlacedOrder>('/orders', {
        method: 'POST',
        body: {
          items: availableItems.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
          shipping: {
            contactName: form.contactName,
            contactEmail: form.contactEmail,
            contactPhone: form.contactPhone,
            line1: form.line1,
            line2: form.line2,
            city: form.city,
            state: form.state,
            postalCode: form.postalCode,
            country: form.country,
          },
          paymentMethod: 'cod',
          notes: form.notes,
        },
      });
      await refresh();
      navigate(`/order-confirmation/${order.orderNumber}`, { replace: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not place the order.';
      setError(message);
      toast(message, 'error');
      await refresh(); // stock may have changed
    } finally {
      setPlacing(false);
    }
  };

  if (availableItems.length === 0) {
    return (
      <div className="container section">
        <div className="empty-state">
          <span className="empty-icon">
            <Package size={28} />
          </span>
          <h2>Nothing to check out</h2>
          <p>Your cart is empty or contains only unavailable items.</p>
          <Link to="/shop" className="btn btn-primary">
            Back to the shop
          </Link>
        </div>
      </div>
    );
  }

  const inputValid =
    form.contactName.trim().length >= 2 &&
    /.+@.+\..+/.test(form.contactEmail) &&
    form.contactPhone.trim().length >= 6 &&
    form.line1.trim().length >= 3 &&
    form.city.trim().length >= 2 &&
    form.state.trim().length >= 2 &&
    form.postalCode.trim().length >= 3;

  return (
    <div className="container section-tight">
      <h1>Checkout</h1>
      <div className="checkout-steps" aria-label="Checkout progress">
        <span className="step done">
          <span className="step-num">
            <Check size={12} />
          </span>
          Cart
        </span>
        <span className="sep muted">———</span>
        <span className="step active">
          <span className="step-num">2</span>
          Delivery &amp; payment
        </span>
        <span className="sep muted">———</span>
        <span className="step">
          <span className="step-num">3</span>
          Confirmation
        </span>
      </div>

      <form onSubmit={placeOrder} className="checkout-layout">
        <div>
          {error && <div className="form-banner error">{error}</div>}

          {/* ----------------------------------------------- addresses */}
          {addresses.length > 0 && (
            <div style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1.05rem' }}>Saved addresses</h3>
              <div style={{ display: 'grid', gap: '0.6rem' }}>
                {addresses.map((address) => (
                  <label key={address.id} className="address-card" style={{ display: 'block' }}>
                    <input
                      type="radio"
                      name="address"
                      style={{ marginRight: '0.6rem' }}
                      checked={selectedAddress === address.id}
                      onChange={() => {
                        setSelectedAddress(address.id);
                        applyAddress(address);
                      }}
                    />
                    <span className="addr-label">{address.label}</span>{' '}
                    <strong>{address.recipientName}</strong>
                    <div className="small muted" style={{ marginTop: '0.25rem' }}>
                      {address.line1}
                      {address.line2 ? `, ${address.line2}` : ''}, {address.city}, {address.state}{' '}
                      {address.postalCode}, {address.country} · {address.phone}
                    </div>
                  </label>
                ))}
                <label className="address-card" style={{ display: 'block' }}>
                  <input
                    type="radio"
                    name="address"
                    checked={selectedAddress === 'new'}
                    onChange={() => {
                      setSelectedAddress('new');
                      setForm((f) => ({
                        ...f,
                        contactName: '',
                        contactPhone: '',
                        line1: '',
                        line2: '',
                        city: '',
                        state: '',
                        postalCode: '',
                      }));
                    }}
                  />
                  <Plus size={14} style={{ verticalAlign: -2, marginRight: 4 }} />
                  Use a new address
                </label>
              </div>
            </div>
          )}

          <h3 style={{ fontSize: '1.05rem' }}>Delivery details</h3>
          <div className="form-row">
            <div className="field">
              <label htmlFor="co-name">Full name</label>
              <input id="co-name" className="input" required value={form.contactName} onChange={set('contactName')} autoComplete="name" />
            </div>
            <div className="field">
              <label htmlFor="co-phone">Phone</label>
              <input id="co-phone" className="input" required value={form.contactPhone} onChange={set('contactPhone')} autoComplete="tel" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="co-email">Email</label>
            <input id="co-email" className="input" required type="email" value={form.contactEmail} onChange={set('contactEmail')} autoComplete="email" />
          </div>
          <div className="field">
            <label htmlFor="co-line1">Street address</label>
            <input id="co-line1" className="input" required value={form.line1} onChange={set('line1')} autoComplete="address-line1" />
          </div>
          <div className="field">
            <label htmlFor="co-line2">Apartment, suite, etc. (optional)</label>
            <input id="co-line2" className="input" value={form.line2} onChange={set('line2')} autoComplete="address-line2" />
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="co-city">City</label>
              <input id="co-city" className="input" required value={form.city} onChange={set('city')} autoComplete="address-level2" />
            </div>
            <div className="field">
              <label htmlFor="co-state">State / region</label>
              <input id="co-state" className="input" required value={form.state} onChange={set('state')} autoComplete="address-level1" />
            </div>
            <div className="field">
              <label htmlFor="co-zip">Postal code</label>
              <input id="co-zip" className="input" required value={form.postalCode} onChange={set('postalCode')} autoComplete="postal-code" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="co-country">Country</label>
            <input id="co-country" className="input" required value={form.country} onChange={set('country')} autoComplete="country-name" />
          </div>
          <div className="field">
            <label htmlFor="co-notes">Delivery notes (optional)</label>
            <textarea id="co-notes" className="textarea" rows={2} value={form.notes} onChange={set('notes')} placeholder="Buzzer code, safe spot to leave the package…" />
          </div>

          <h3 style={{ fontSize: '1.05rem', marginTop: '1.75rem' }}>Payment method</h3>
          <div className="payment-option selected">
            <span className="pay-icon">
              <Banknote size={20} />
            </span>
            <div>
              <strong>Cash on delivery</strong>
              <div className="pay-note">
                Pay in cash when your order arrives. A courier will contact you
                before delivery. No online payment is taken on this demo store.
              </div>
            </div>
            <Check size={18} style={{ marginLeft: 'auto', color: 'var(--sage-600)' }} />
          </div>
        </div>

        {/* -------------------------------------------------- summary */}
        <aside className="card summary-card">
          <h3>Order summary</h3>
          {availableItems.map((item) => (
            <div key={item.productId} className="order-review-line">
              <span>
                {item.quantity} × {item.name}
              </span>
              <span>{formatPrice(item.unitPrice * item.quantity)}</span>
            </div>
          ))}
          <hr />
          <div className="summary-row">
            <span>Subtotal</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <div className="summary-row">
            <span>Shipping</span>
            <span>{shippingFee === 0 ? 'Free' : formatPrice(shippingFee)}</span>
          </div>
          <div className="summary-row total">
            <span>Total</span>
            <span>{formatPrice(total)}</span>
          </div>
          <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={placing || !inputValid}>
            {placing ? 'Placing order…' : `Place order — ${formatPrice(total)}`}
          </button>
          <p className="small muted" style={{ margin: '0.75rem 0 0', textAlign: 'center' }}>
            By placing the order you agree to our{' '}
            <Link to="/terms">terms</Link> and <Link to="/return-policy">return policy</Link>.
          </p>
        </aside>
      </form>
    </div>
  );
}
