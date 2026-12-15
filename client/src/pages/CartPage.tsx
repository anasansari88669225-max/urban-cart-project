import { ImageOff, Minus, Package, Plus, ShoppingBag, Trash2, TriangleAlert } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { formatPrice, FREE_SHIPPING_THRESHOLD, shippingFeeFor } from '../lib/format';

export default function CartPage() {
  const { items, subtotal, loading, updateQuantity, removeItem, clearCart, busyProductId } = useCart();
  const { session } = useAuth();
  const navigate = useNavigate();

  const shippingFee = shippingFeeFor(subtotal);
  const total = subtotal + shippingFee;
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const hasUnavailable = items.some((item) => !item.available);

  if (loading) {
    return (
      <div className="container section">
        <h1>Your cart</h1>
        <p className="muted">Loading…</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container section">
        <div className="empty-state">
          <span className="empty-icon">
            <ShoppingBag size={30} />
          </span>
          <h2>Your cart is empty</h2>
          <p>Looks like you have not added anything yet — the good stuff is one click away.</p>
          <Link to="/shop" className="btn btn-primary">
            Start shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container section-tight">
      <h1 style={{ marginBottom: '0.25rem' }}>Your cart</h1>
      <p className="muted">
        {items.length} product{items.length === 1 ? '' : 's'} · prices update live
      </p>

      <div className="cart-layout">
        <div>
          {hasUnavailable && (
            <div className="form-banner error" style={{ display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
              <TriangleAlert size={16} />
              One or more items are no longer available. Remove them to continue to checkout.
            </div>
          )}

          <div className="cart-lines">
            {items.map((item) => (
              <div key={item.productId} className="cart-line" aria-busy={busyProductId === item.productId}>
                <Link to={`/product/${item.slug}`}>
                  {item.imageUrl ? (
                    <img
                    src={item.imageUrl}
                    alt={item.name}
                    width="96"
                    height="96"
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                  ) : (
                    <span className="img-fallback">
                      <ImageOff size={24} />
                    </span>
                  )}
                </Link>

                <div className="cart-line-info">
                  <span className="product-brand">{item.brand}</span>
                  <Link to={`/product/${item.slug}`} className="product-name-link">
                    {item.name}
                  </Link>
                  <span className="small muted">{formatPrice(item.unitPrice)} each</span>

                  {!item.available && (
                    <span className="badge badge-stock-out" style={{ marginTop: '0.3rem', width: 'fit-content' }}>
                      No longer available
                    </span>
                  )}

                  <div className="cart-line-controls">
                    <div className="qty-stepper">
                      <button
                        onClick={() => void updateQuantity(item.productId, item.quantity - 1)}
                        disabled={item.quantity <= 1 || busyProductId === item.productId}
                        aria-label="Decrease quantity"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="qty-value">{item.quantity}</span>
                      <button
                        onClick={() => void updateQuantity(item.productId, Math.min(item.quantity + 1, item.stockQuantity))}
                        disabled={
                          !item.available ||
                          item.quantity >= item.stockQuantity ||
                          busyProductId === item.productId
                        }
                        aria-label="Increase quantity"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <button className="cart-line-remove" onClick={() => void removeItem(item.productId)}>
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </div>

                <div className="cart-line-price">
                  <span className={`price-current ${item.available ? '' : 'muted'}`}>
                    {formatPrice(item.unitPrice * item.quantity)}
                  </span>
                  {item.available && item.stockQuantity <= 5 && (
                    <span className="badge badge-stock-low">Only {item.stockQuantity} left</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <Link to="/shop" className="btn btn-outline btn-sm">
              ← Continue shopping
            </Link>
            <button className="btn btn-ghost btn-sm" onClick={() => void clearCart()} style={{ color: 'var(--red-600)' }}>
              <Trash2 size={14} /> Clear cart
            </button>
          </div>
        </div>

        <aside className="card summary-card">
          <h3>Order summary</h3>
          <div className="summary-row">
            <span>Subtotal</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <div className="summary-row">
            <span>Shipping</span>
            <span>{shippingFee === 0 ? 'Free' : formatPrice(shippingFee)}</span>
          </div>
          {remainingForFreeShipping > 0 && (
            <p className="shipping-hint">
              Add {formatPrice(remainingForFreeShipping)} more for free shipping.
            </p>
          )}
          <div className="summary-row total">
            <span>Total</span>
            <span>{formatPrice(total)}</span>
          </div>
          <p className="small muted" style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
            <Package size={14} /> Cash on delivery available
          </p>
          <button
            className="btn btn-primary btn-lg btn-block"
            onClick={() => navigate('/checkout')}
            disabled={hasUnavailable}
          >
            Proceed to checkout
          </button>
          {!session && (
            <p className="small muted" style={{ margin: '0.75rem 0 0', textAlign: 'center' }}>
              You will be asked to <Link to="/login">sign in</Link> at checkout.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
