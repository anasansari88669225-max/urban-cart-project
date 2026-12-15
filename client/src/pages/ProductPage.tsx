import {
  Heart,
  ImageOff,
  Minus,
  Plus,
  RotateCcw,
  Scale,
  ShieldCheck,
  ShoppingCart,
  Truck,
  BadgeCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ProductCard from '../components/product/ProductCard';
import Rating from '../components/product/Rating';
import { CardSkeleton, ErrorState } from '../components/ui/States';
import { useCart } from '../context/CartContext';
import { useCompare } from '../context/CompareContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';
import { api } from '../lib/api';
import { formatDate, formatPrice } from '../lib/format';
import type { ProductDetail, ProductReview } from '../lib/types';

export default function ProductPage() {
  const { slug } = useParams<{ slug: string }>();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [error, setError] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [tab, setTab] = useState<'description' | 'specs' | 'reviews'>('description');
  const { addItem } = useCart();
  const { toggle: toggleWishlist, productIds: wishlistIds } = useWishlist();
  const { has: inCompare, toggle: toggleCompare, full } = useCompare();
  const { toast } = useToast();
  const { session } = useAuth();
  const [reviewList, setReviewList] = useState<ProductReview[]>([]);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setProduct(null);
    setError(false);
    setActiveImage(0);
    setQuantity(1);
    setTab('description');
    api<ProductDetail>(`/products/${slug}`)
      .then((data) => {
        if (!cancelled) {
          setProduct(data);
          setReviewList(data.reviews);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (error) {
    return (
      <div className="container section">
        <ErrorState
          title="Product not found"
          message="This product does not exist or is no longer available."
        />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container section">
        <CardSkeleton lines={6} />
      </div>
    );
  }

  const discountActive = product.price < product.basePrice;
  const inWishlist = wishlistIds.has(product.id);

  const handleAddToCart = async () => {
    try {
      await addItem(product.id, quantity);
      toast(`${quantity} × ${product.name} added to cart`, 'success');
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
      toast('You can compare up to 4 products', 'info');
      return;
    }
    toggleCompare(product.id);
    toast(inCompare(product.id) ? 'Removed from compare' : 'Added to compare', 'success');
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) {
      toast('Sign in to write a review', 'info');
      return;
    }
    if (reviewForm.body.trim().length < 4) {
      toast('Please write at least a few words', 'error');
      return;
    }
    setSubmittingReview(true);
    try {
      const result = await api<{ review: ProductReview }>(`/reviews/product/${product.id}`, {
        method: 'POST',
        body: reviewForm,
      });
      setReviewList((current) => [result.review, ...current]);
      setReviewForm({ rating: 5, title: '', body: '' });
      toast('Thanks — your review is live!', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const ratingBuckets = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: reviewList.filter((r) => r.rating === stars).length,
  }));

  return (
    <div className="container section-tight">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span className="sep">/</span>
        <Link to="/shop">Shop</Link>
        <span className="sep">/</span>
        <Link to={`/shop?category=${product.categorySlug}`}>{product.categoryName}</Link>
        <span className="sep">/</span>
        <span>{product.name}</span>
      </nav>

      <div className="product-page">
        {/* ---------------------------------------------------- gallery */}
        <div className="gallery">
          <div className="gallery-main">
            {product.images[activeImage] ? (
              <img
                key={activeImage}
                src={product.images[activeImage].url}
                alt={product.images[activeImage].alt}
                width="720"
                height="720"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <span className="img-fallback">
                <ImageOff size={48} />
              </span>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="gallery-thumbs">
              {product.images.map((image, i) => (
                <button
                  key={image.url}
                  className={`gallery-thumb ${i === activeImage ? 'active' : ''}`}
                  onClick={() => setActiveImage(i)}
                  aria-label={`Show image ${i + 1}`}
                >
                  <img
                    src={image.url}
                    alt={image.alt}
                    loading="lazy"
                    width="76"
                    height="76"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* -------------------------------------------------- buy panel */}
        <div className="buy-panel">
          <span className="product-brand">{product.brand}</span>
          <h1>{product.name}</h1>

          <div className="buy-rating-row">
            <Rating value={product.rating} count={product.reviewCount} />
            <button className="btn btn-ghost btn-sm" onClick={() => setTab('reviews')}>
              {product.reviewCount} reviews
            </button>
          </div>

          <div className="buy-price-row">
            <span className={`price-current ${discountActive ? 'discounted' : ''}`}>
              {formatPrice(product.price)}
            </span>
            {discountActive && (
              <>
                <span className="price-was">{formatPrice(product.basePrice)}</span>
                <span className="badge badge-sale">
                  −{Math.round(product.discountPercentage)}%
                </span>
              </>
            )}
          </div>

          <span className={`stock-line ${product.inStock ? '' : 'muted'}`}>
            <span className={`stock-dot ${product.inStock ? (product.stockQuantity <= 5 ? 'low' : 'in') : 'out'}`} />
            {product.inStock
              ? product.stockQuantity <= 5
                ? `Low stock — only ${product.stockQuantity} left`
                : `In stock — ${product.stockQuantity} available`
              : 'Out of stock'}
          </span>

          <div className="qty-row">
            <span className="small muted">Quantity</span>
            <div className="qty-stepper">
              <button onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} aria-label="Decrease quantity">
                <Minus size={15} />
              </button>
              <span className="qty-value">{quantity}</span>
              <button
                onClick={() => setQuantity((q) => Math.min(product.stockQuantity || 1, q + 1))}
                disabled={!product.inStock || quantity >= product.stockQuantity}
                aria-label="Increase quantity"
              >
                <Plus size={15} />
              </button>
            </div>
          </div>

          <div className="buy-actions">
            <button className="btn btn-primary btn-lg" onClick={handleAddToCart} disabled={!product.inStock}>
              <ShoppingCart size={17} />
              {product.inStock ? 'Add to cart' : 'Out of stock'}
            </button>
            <button
              className={`btn btn-outline btn-lg ${inWishlist ? 'active' : ''}`}
              onClick={handleWishlist}
              aria-pressed={inWishlist}
            >
              <Heart size={17} fill={inWishlist ? 'currentColor' : 'none'} />
              {inWishlist ? 'Saved' : 'Wishlist'}
            </button>
            <button className="btn btn-outline btn-lg" onClick={handleCompare} aria-pressed={inCompare(product.id)}>
              <Scale size={17} />
              Compare
            </button>
          </div>

          <div className="buy-perks">
            <span className="perk">
              <Truck size={16} />
              Free shipping on orders over $75 · flat $6.99 below
            </span>
            <span className="perk">
              <ShieldCheck size={16} />
              Cash on delivery — pay when it arrives
            </span>
            <span className="perk">
              <RotateCcw size={16} />
              30-day returns, no questions asked
            </span>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------- tabs */}
      <div className="product-tabs">
        <div className="tab-list" role="tablist">
          <button className={`tab-btn ${tab === 'description' ? 'active' : ''}`} onClick={() => setTab('description')} role="tab" aria-selected={tab === 'description'}>
            Description
          </button>
          <button className={`tab-btn ${tab === 'specs' ? 'active' : ''}`} onClick={() => setTab('specs')} role="tab" aria-selected={tab === 'specs'}>
            Specifications
          </button>
          <button className={`tab-btn ${tab === 'reviews' ? 'active' : ''}`} onClick={() => setTab('reviews')} role="tab" aria-selected={tab === 'reviews'}>
            Reviews ({reviewList.length})
          </button>
        </div>

        {tab === 'description' && (
          <div className="fade-up">
            <p style={{ maxWidth: '72ch' }}>{product.description}</p>
            <p className="muted small" style={{ maxWidth: '72ch' }}>
              Every Urban Cart product ships with its full retail packaging and a
              12-month warranty handled by our team. Questions about fit or
              specs? Ask Aria, our AI assistant — she knows this catalog.
            </p>
          </div>
        )}

        {tab === 'specs' && (
          <div className="table-wrap fade-up" style={{ maxWidth: 760 }}>
            <table className="data-table">
              <tbody>
                {product.specs.map((spec) => (
                  <tr key={spec.label}>
                    <th style={{ width: '32%' }}>{spec.label}</th>
                    <td>{spec.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'reviews' && (
          <div className="fade-up">
            <div className="rating-summary">
              <div>
                <div className="big-score">{product.rating > 0 ? product.rating.toFixed(1) : '—'}</div>
                <Rating value={product.rating} showValue={false} />
                <div className="small muted">{product.reviewCount} reviews</div>
              </div>
              <div className="rating-bars">
                {ratingBuckets.map((bucket) => (
                  <div key={bucket.stars} className="rating-bar-row">
                    <span>{bucket.stars}★</span>
                    <span className="rating-bar">
                      <span
                        style={{
                          width: `${reviewList.length > 0 ? (bucket.count / reviewList.length) * 100 : 0}%`,
                        }}
                      />
                    </span>
                    <span>{bucket.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={submitReview} className="card" style={{ padding: '1.25rem 1.5rem', marginBottom: '1.5rem' }}>
              <h3 style={{ marginBottom: '0.75rem' }}>Write a review</h3>
              <div className="form-row">
                <div className="field">
                  <label>Rating</label>
                  <select
                    className="select"
                    value={reviewForm.rating}
                    onChange={(e) => setReviewForm((f) => ({ ...f, rating: Number(e.target.value) }))}
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} star{n > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Title</label>
                  <input
                    className="input"
                    placeholder="Sums it up…"
                    value={reviewForm.title}
                    onChange={(e) => setReviewForm((f) => ({ ...f, title: e.target.value }))}
                    maxLength={120}
                  />
                </div>
              </div>
              <div className="field">
                <label>Your review</label>
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder="What did you like or dislike?"
                  value={reviewForm.body}
                  onChange={(e) => setReviewForm((f) => ({ ...f, body: e.target.value }))}
                  maxLength={2000}
                />
              </div>
              <button className="btn btn-primary btn-sm" type="submit" disabled={submittingReview}>
                {submittingReview ? 'Submitting…' : 'Submit review'}
              </button>
              {!session && (
                <p className="small muted" style={{ margin: '0.6rem 0 0' }}>
                  <Link to="/login">Sign in</Link> to publish a review.
                </p>
              )}
            </form>

            {reviewList.length === 0 && (
              <p className="muted">No reviews yet — be the first to write one.</p>
            )}

            {reviewList.map((review) => (
              <article key={review.id} className="review-item">
                <div className="review-head">
                  <span className="review-avatar">{review.authorName.slice(0, 1).toUpperCase()}</span>
                  <span>
                    <span className="review-author">{review.authorName}</span>{' '}
                    {review.verifiedPurchase && (
                      <span className="review-verified">
                        <BadgeCheck size={13} /> Verified purchase
                      </span>
                    )}
                  </span>
                  <span className="review-date">{formatDate(review.createdAt)}</span>
                </div>
                <Rating value={review.rating} size={13} showValue={false} />
                {review.title && <div className="review-title">{review.title}</div>}
                <p className="review-body">{review.body}</p>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* ------------------------------------------------------ related */}
      {product.related.length > 0 && (
        <section className="section-tight" style={{ marginTop: '2rem' }}>
          <div className="section-head">
            <div>
              <span className="eyebrow">You might also like</span>
              <h2>Related products</h2>
            </div>
            <Link to={`/shop?category=${product.categorySlug}`} className="btn btn-outline btn-sm">
              More in {product.categoryName}
            </Link>
          </div>
          <div className="product-grid tiled-4">
            {product.related.map((related) => (
              <ProductCard key={related.id} product={related} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
