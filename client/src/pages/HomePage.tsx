import { ArrowRight, Check, Package, RotateCcw, Search, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/product/ProductCard';
import { ProductGridSkeleton } from '../components/ui/States';
import { openAssistant } from '../components/ai/AssistantWidget';
import { api } from '../lib/api';
import type { Category, HomePageCollections, ProductCard as ProductCardData } from '../lib/types';
import NewsletterForm from '../components/NewsletterForm';

const HERO_IMAGE = '/images/hero/main.jpg';

export default function HomePage() {
  const [collections, setCollections] = useState<HomePageCollections | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [homeData, categoryData] = await Promise.all([
          api<HomePageCollections>('/products/home'),
          api<Category[]>('/categories'),
        ]);
        if (!cancelled) {
          setCollections(homeData);
          setCategories(categoryData);
        }
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    window.location.assign(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  return (
    <>
      {/* ---------------------------------------------------------- hero */}
      <section className="hero">
        <div className="container hero-inner">
          <div>
            <span className="eyebrow">AI-assisted shopping</span>
            <h1>
              Tech worth <em>carrying</em>,<br />
              curated for city life.
            </h1>
            <p className="hero-lede">
              Audio, computers, wearables and smart living — hand-picked gear with
              honest specs and live stock. Ask our AI assistant and get
              recommendations grounded in what is actually available.
            </p>
            <form className="hero-search" onSubmit={submitSearch} role="search">
              <Search size={17} style={{ marginLeft: '0.9rem', color: 'var(--text-faint)' }} />
              <input
                type="search"
                placeholder="Search headphones, laptops, drones…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search products"
              />
              <button className="btn btn-primary" type="submit">
                Search
              </button>
            </form>
            <div className="hero-cta-row">
              <span className="tick">
                <Check size={15} /> Cash on delivery
              </span>
              <span className="tick">
                <Truck size={15} /> Free shipping over $75
              </span>
              <span className="tick">
                <RotateCcw size={15} /> 30-day returns
              </span>
            </div>
          </div>

          <div className="hero-visual">
            <img
                src={HERO_IMAGE}
                alt="Premium headphones on a dark stone surface"
                width="720"
                height="612"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            <button className="hero-chip" onClick={openAssistant} type="button">
              <span>
                <strong style={{ fontFamily: 'var(--font-display)' }}>
                  <Sparkles size={14} style={{ verticalAlign: -2, marginRight: 4, color: 'var(--ember-500)' }} />
                  “Find me gaming headphones under $100”
                </strong>
                <small>Ask Aria — she checks real stock before answering</small>
              </span>
              <span className="btn btn-accent btn-sm">Ask now</span>
            </button>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ trust bar */}
      <div className="trust-bar">
        <div className="container" style={{ display: 'grid', gridTemplateColumns: 'inherit', gap: 1 }}>
          <div className="trust-item">
            <Truck size={22} />
            <span>
              <strong>Free shipping over $75</strong>
              <span>Flat $6.99 below that</span>
            </span>
          </div>
          <div className="trust-item">
            <Package size={22} />
            <span>
              <strong>Cash on delivery</strong>
              <span>Pay when your order arrives</span>
            </span>
          </div>
          <div className="trust-item">
            <RotateCcw size={22} />
            <span>
              <strong>30-day returns</strong>
              <span>No-questions refunds</span>
            </span>
          </div>
          <div className="trust-item">
            <ShieldCheck size={22} />
            <span>
              <strong>Verified reviews</strong>
              <span>From real purchasers</span>
            </span>
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------- categories */}
      <section className="section-tight container">
        <div className="section-head">
          <div>
            <span className="eyebrow">Browse</span>
            <h2>Shop by category</h2>
          </div>
          <Link to="/shop" className="btn btn-outline btn-sm">
            All products <ArrowRight size={15} />
          </Link>
        </div>
        <div className="category-tiles">
          {categories.length === 0 && !error && <CategoryTilesSkeleton />}
          {categories.map((category) => (
            <Link key={category.slug} to={`/shop?category=${category.slug}`} className="category-tile">
              {category.imageUrl && (
                <img
                src={category.imageUrl}
                alt={category.name}
                loading="lazy"
                width="240"
                height="180"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              )}
              <span className="tile-label">
                {category.name}
                <small>{category.productCount} products</small>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* --------------------------------------------------------- AI band */}
      <section className="section-tight container">
        <div className="ai-section">
          <div className="ai-section-inner">
            <div>
              <span className="eyebrow" style={{ color: 'var(--ember-500)' }}>
                AI Shopping Assistant
              </span>
              <h2>Meet Aria. She actually checks the shelves.</h2>
              <p>
                Aria is powered by Google Gemini and connected directly to our
                catalog database. She searches real products, respects your
                budget, compares specs side-by-side and never recommends
                anything that is out of stock.
              </p>
              <ul className="ai-features">
                <li>
                  <span className="feat-ico">
                    <Sparkles size={13} />
                  </span>
                  Natural-language requests — “gift ideas for a coffee lover under $100”
                </li>
                <li>
                  <span className="feat-ico">
                    <Sparkles size={13} />
                  </span>
                  Real-time stock and price checks before every recommendation
                </li>
                <li>
                  <span className="feat-ico">
                    <Sparkles size={13} />
                  </span>
                  Side-by-side comparisons using actual product specifications
                </li>
                <li>
                  <span className="feat-ico">
                    <Sparkles size={13} />
                  </span>
                  Honest alternatives when something is unavailable
                </li>
              </ul>
              <button className="btn btn-accent" onClick={openAssistant}>
                <Sparkles size={16} /> Chat with Aria
              </button>
            </div>

            <div className="ai-demo-card">
              <div className="ai-demo-msg user">I need headphones under $100 for gaming.</div>
              <div className="ai-demo-msg assistant">
                Two in-stock options fit that budget: the <strong>Volt Arc Lite Gaming Headset</strong> ($89,
                7.1 surround, 35 h battery) and the <strong>Sonique Drift Buds 2</strong> ($89, if you prefer
                earbuds). Both are in stock right now — want a quick comparison?
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- featured */}
      <ProductRail
        eyebrow="Staff picks"
        title="Featured this month"
        link="/shop"
        products={collections?.featured}
        error={error}
      />

      {/* ---------------------------------------------------------- promo */}
      <section className="section-tight container">
        <div className="promo-band">
          <div className="promo-copy">
            <span className="eyebrow" style={{ color: 'var(--ember-500)' }}>
              Mid-season event
            </span>
            <h2>Up to 25% off audio &amp; smart living</h2>
            <p>
              Selected Sonique, Meridian and Loam gear at its lowest price this
              season — while the shelf lasts. Cash on delivery available on every order.
            </p>
            <span className="promo-code">URBAN10 — extra 10% in the newsletter</span>
          </div>
          <div className="promo-art">
            <img
                src="/images/hero/about.jpg"
                alt="City street at dusk"
                loading="lazy"
                width="620"
                height="420"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- trending */}
      <ProductRail
        eyebrow="Moving fast"
        title="Trending now"
        link="/shop?sort=bestselling"
        products={collections?.trending}
        error={error}
      />

      {/* ---------------------------------------------------- best sellers */}
      <ProductRail
        eyebrow="Customer favorites"
        title="Best sellers"
        link="/shop?sort=bestselling"
        products={collections?.bestSellers}
        error={error}
      />

      {/* ----------------------------------------------------- new arrivals */}
      <ProductRail
        eyebrow="Just landed"
        title="New arrivals"
        link="/shop?sort=newest"
        products={collections?.newArrivals}
        error={error}
      />

      {/* ------------------------------------------------------ newsletter */}
      <section className="newsletter-band">
        <div className="container newsletter-inner">
          <div className="newsletter-copy">
            <h2 style={{ fontSize: '1.4rem' }}>Join the Urban Cart list</h2>
            <p className="muted" style={{ margin: 0 }}>
              Early access to drops, honest reviews and a 10% welcome code. One
              email a week, maximum.
            </p>
          </div>
          <NewsletterForm />
        </div>
      </section>
    </>
  );
}

function ProductRail({
  eyebrow,
  title,
  link,
  products,
  error,
}: {
  eyebrow: string;
  title: string;
  link: string;
  products?: ProductCardData[];
  error?: boolean;
}) {
  return (
    <section className="section-tight container">
      <div className="section-head">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
        </div>
        <Link to={link} className="btn btn-outline btn-sm">
          View all <ArrowRight size={15} />
        </Link>
      </div>
      {products ? (
        products.length > 0 ? (
          <div className="product-grid tiled-4 fade-up">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : null
      ) : error ? null : (
        <ProductGridSkeleton count={4} />
      )}
    </section>
  );
}

function CategoryTilesSkeleton() {
  return (
    <>
      {Array.from({ length: 7 }, (_, i) => (
        <div key={i} className="skeleton" style={{ aspectRatio: '4 / 3', borderRadius: 12 }} />
      ))}
    </>
  );
}
