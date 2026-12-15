import { Heart, ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import ProductCard from '../../components/product/ProductCard';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useWishlist } from '../../context/WishlistContext';

export default function WishlistPage() {
  const { items, loading } = useWishlist();
  const { addItem } = useCart();
  const { toast } = useToast();

  if (loading) return <p className="muted">Loading…</p>;

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <span className="empty-icon">
          <Heart size={28} />
        </span>
        <h3>Your wishlist is empty</h3>
        <p>Tap the heart on any product to save it for later.</p>
        <Link to="/shop" className="btn btn-primary">
          Browse the shop
        </Link>
      </div>
    );
  }

  const addAll = async () => {
    let added = 0;
    for (const item of items) {
      if (!item.product.inStock) continue;
      try {
        await addItem(item.productId, 1);
        added += 1;
      } catch {
        /* skip unavailable */
      }
    }
    toast(
      added > 0 ? `${added} item${added === 1 ? '' : 's'} added to your cart` : 'Nothing in stock to add',
      added > 0 ? 'success' : 'info',
    );
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h2 style={{ fontSize: '1.15rem', margin: 0 }}>{items.length} saved item{items.length === 1 ? '' : 's'}</h2>
        <button className="btn btn-primary btn-sm" onClick={addAll}>
          <ShoppingBag size={15} /> Add in-stock to cart
        </button>
      </div>
      <div className="product-grid wishlist-grid">
        {items.map((item) => (
          <ProductCard key={item.productId} product={item.product} />
        ))}
      </div>
    </div>
  );
}
