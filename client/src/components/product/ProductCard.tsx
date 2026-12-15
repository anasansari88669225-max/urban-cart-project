import { Heart, ImageOff, Scale, ShoppingCart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useCompare } from '../../context/CompareContext';
import { useToast } from '../../context/ToastContext';
import { useWishlist } from '../../context/WishlistContext';
import { formatPrice } from '../../lib/format';
import type { ProductCard as ProductCardType } from '../../lib/types';
import Rating from './Rating';

interface ProductCardProps {
  product: ProductCardType;
}

export default function ProductCard({ product }: ProductCardProps) {
  const { addItem } = useCart();
  const { toggle: toggleWishlist, productIds: wishlistIds } = useWishlist();
  const { has: inCompare, toggle: toggleCompare, full } = useCompare();
  const { toast } = useToast();

  const discountActive = product.price < product.basePrice;

  const handleAddToCart = async () => {
    if (!product.inStock) return;
    try {
      await addItem(product.id, 1);
      toast(`${product.name} added to cart`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not add to cart', 'error');
    }
  };

  const handleWishlist = async () => {
    const result = await toggleWishlist(product.id);
    if (result === 'auth-required') {
      toast('Sign in to save items to your wishlist', 'info');
      return;
    }
    toast(result === 'added' ? 'Saved to your wishlist' : 'Removed from wishlist', 'success');
  };

  const handleCompare = () => {
    if (!inCompare(product.id) && full) {
      toast(`You can compare up to ${4} products`, 'info');
      return;
    }
    toggleCompare(product.id);
    toast(inCompare(product.id) ? 'Removed from compare' : 'Added to compare', 'success');
  };

  return (
    <article className="product-card">
      <div className="product-media">
        <Link to={`/product/${product.slug}`} aria-label={product.name}>
          {product.imageUrl ? (
            <img
              src={product.imageUrl}
              alt={product.name}
              loading="lazy"
              width="400"
              height="400"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
          ) : (
            <span className="img-fallback">
              <ImageOff size={32} />
            </span>
          )}
        </Link>
        <div className="card-badges">
          {discountActive && (
            <span className="badge badge-sale">−{Math.round(product.discountPercentage)}%</span>
          )}
          {product.isNewArrival && <span className="badge badge-new">New</span>}
          {product.isBestSeller && <span className="badge badge-best">Best seller</span>}
          {!product.isNewArrival && !product.isBestSeller && product.isTrending && (
            <span className="badge badge-trend">Trending</span>
          )}
        </div>
        <div className="card-fabs">
          <button
            className={`card-fab ${wishlistIds.has(product.id) ? 'active' : ''}`}
            onClick={handleWishlist}
            aria-label={wishlistIds.has(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}
            title="Wishlist"
          >
            <Heart size={16} fill={wishlistIds.has(product.id) ? 'currentColor' : 'none'} />
          </button>
          <button
            className={`card-fab ${inCompare(product.id) ? 'active' : ''}`}
            onClick={handleCompare}
            aria-label="Add to compare"
            title="Compare"
          >
            <Scale size={16} />
          </button>
        </div>
      </div>

      <div className="product-info">
        <span className="product-brand">{product.brand}</span>
        <Link to={`/product/${product.slug}`} className="product-name-link">
          {product.name}
        </Link>
        <div className="product-meta-row">
          <Rating value={product.rating} count={product.reviewCount} />
        </div>
        <div className="product-meta-row">
          {product.inStock ? (
            product.stockQuantity <= 5 ? (
              <span className="badge badge-stock-low">Only {product.stockQuantity} left</span>
            ) : (
              <span className="badge badge-stock-in">In stock</span>
            )
          ) : (
            <span className="badge badge-stock-out">Out of stock</span>
          )}
        </div>
        <div className="product-price-row">
          <span className={`price-current ${discountActive ? 'discounted' : ''}`}>
            {formatPrice(product.price)}
          </span>
          {discountActive && (
            <>
              <span className="price-was">{formatPrice(product.basePrice)}</span>
              <span className="price-save">
                Save {formatPrice(product.basePrice - product.price)}
              </span>
            </>
          )}
        </div>
        <button
          className="btn btn-primary btn-sm btn-block"
          onClick={handleAddToCart}
          disabled={!product.inStock}
          style={{ marginTop: '0.55rem' }}
        >
          <ShoppingCart size={15} />
          {product.inStock ? 'Add to cart' : 'Out of stock'}
        </button>
      </div>
    </article>
  );
}
