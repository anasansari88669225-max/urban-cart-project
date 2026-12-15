import { Check, SlidersHorizontal, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ProductCard from '../components/product/ProductCard';
import Pagination from '../components/ui/Pagination';
import { EmptyState, ErrorState, ProductGridSkeleton } from '../components/ui/States';
import { api, qs } from '../lib/api';
import type { Facets, ProductSearchResult } from '../lib/types';

const SORT_OPTIONS = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
  { value: 'bestselling', label: 'Best selling' },
];

const RATING_OPTIONS = [
  { value: 4, label: '4★ & up' },
  { value: 3, label: '3★ & up' },
];

interface FilterState {
  q: string;
  category: string;
  brands: string[];
  minPrice: string;
  maxPrice: string;
  minRating: number | null;
  inStock: boolean;
  sort: string;
  page: number;
}

function filtersFromParams(params: URLSearchParams): FilterState {
  const brandParam = params.get('brands') ?? '';
  const minRating = params.get('minRating');
  return {
    q: params.get('q') ?? '',
    category: params.get('category') ?? '',
    brands: brandParam ? brandParam.split(',').filter(Boolean) : [],
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
    minRating: minRating ? Number(minRating) : null,
    inStock: params.get('inStock') === 'true',
    sort: params.get('sort') ?? 'featured',
    page: Number(params.get('page') ?? '1') || 1,
  };
}

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => filtersFromParams(searchParams), [searchParams]);

  const [result, setResult] = useState<ProductSearchResult | null>(null);
  const [facets, setFacets] = useState<Facets | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    api<Facets>('/products/facets')
      .then(setFacets)
      .catch(() => setFacets(null));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    api<ProductSearchResult>(
      `/products${qs({
        q: filters.q || undefined,
        category: filters.category || undefined,
        brands: filters.brands.length > 0 ? filters.brands.join(',') : undefined,
        minPrice: filters.minPrice || undefined,
        maxPrice: filters.maxPrice || undefined,
        minRating: filters.minRating ?? undefined,
        inStock: filters.inStock || undefined,
        sort: filters.sort,
        page: filters.page,
        limit: 12,
      })}`,
    )
      .then((data) => {
        if (!cancelled) setResult(data);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters]);

  const updateFilters = useCallback(
    (patch: Partial<FilterState>, resetPage = true) => {
      const next = { ...filters, ...patch, page: resetPage ? 1 : (patch.page ?? filters.page) };
      const params = new URLSearchParams();
      if (next.q) params.set('q', next.q);
      if (next.category) params.set('category', next.category);
      if (next.brands.length > 0) params.set('brands', next.brands.join(','));
      if (next.minPrice) params.set('minPrice', next.minPrice);
      if (next.maxPrice) params.set('maxPrice', next.maxPrice);
      if (next.minRating) params.set('minRating', String(next.minRating));
      if (next.inStock) params.set('inStock', 'true');
      if (next.sort !== 'featured') params.set('sort', next.sort);
      if (next.page > 1) params.set('page', String(next.page));
      setSearchParams(params, { replace: false });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [filters, setSearchParams],
  );

  const toggleBrand = (brand: string) => {
    const brands = filters.brands.includes(brand)
      ? filters.brands.filter((b) => b !== brand)
      : [...filters.brands, brand];
    updateFilters({ brands });
  };

  const clearAll = () => {
    setSearchParams(new URLSearchParams());
    setMobileFiltersOpen(false);
  };

  const activeFilterCount =
    (filters.category ? 1 : 0) +
    filters.brands.length +
    (filters.minPrice ? 1 : 0) +
    (filters.maxPrice ? 1 : 0) +
    (filters.minRating ? 1 : 0) +
    (filters.inStock ? 1 : 0);

  const priceRange = facets?.priceRange;

  return (
    <div className="container section-tight">
      <div className="section-head">
        <div>
          <span className="eyebrow">The catalog</span>
          <h1 style={{ marginBottom: 0 }}>Shop</h1>
        </div>
        <div className="shop-toolbar" style={{ marginBottom: 0 }}>
          <button
            className="btn btn-outline btn-sm filters-drawer-trigger"
            onClick={() => setMobileFiltersOpen((v) => !v)}
          >
            <SlidersHorizontal size={15} /> Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
          <select
            className="select"
            value={filters.sort}
            onChange={(e) => updateFilters({ sort: e.target.value })}
            aria-label="Sort products"
            style={{ width: 'auto' }}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="shop-layout">
        {/* ------------------------------------------------------ filters */}
        <aside className={`filters-panel ${mobileFiltersOpen ? 'open' : ''}`} aria-label="Product filters">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Filters</strong>
            {activeFilterCount > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={clearAll}>
                Clear all
              </button>
            )}
          </div>

          <div className="filter-group">
            <div className="filter-title">Category</div>
            <div className="filter-options">
              <label className="checkbox-row">
                <input
                  type="radio"
                  name="category"
                  checked={filters.category === ''}
                  onChange={() => updateFilters({ category: '' })}
                />
                All categories
              </label>
              {facets?.categories.map((category) => (
                <label key={category.slug} className="checkbox-row">
                  <input
                    type="radio"
                    name="category"
                    checked={filters.category === category.slug}
                    onChange={() => updateFilters({ category: category.slug })}
                  />
                  {category.name}{' '}
                  <span className="muted small">({category.productCount})</span>
                </label>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-title">Price (USD)</div>
            <div className="price-inputs">
              <input
                className="input"
                type="number"
                min={0}
                placeholder={priceRange ? `min ${Math.floor(priceRange.min)}` : 'min'}
                value={filters.minPrice}
                onChange={(e) => updateFilters({ minPrice: e.target.value })}
                aria-label="Minimum price"
              />
              <input
                className="input"
                type="number"
                min={0}
                placeholder={priceRange ? `max ${Math.ceil(priceRange.max)}` : 'max'}
                value={filters.maxPrice}
                onChange={(e) => updateFilters({ maxPrice: e.target.value })}
                aria-label="Maximum price"
              />
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-title">Brand</div>
            <div className="filter-options">
              {facets?.brands.map((brand) => (
                <label key={brand} className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={filters.brands.includes(brand)}
                    onChange={() => toggleBrand(brand)}
                  />
                  {brand}
                </label>
              ))}
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-title">Rating</div>
            <div className="rating-filter">
              {RATING_OPTIONS.map((option) => (
                <label key={option.value} className="checkbox-row">
                  <input
                    type="radio"
                    name="rating"
                    checked={filters.minRating === option.value}
                    onChange={() => updateFilters({ minRating: option.value })}
                  />
                  {option.label}
                </label>
              ))}
              <label className="checkbox-row">
                <input
                  type="radio"
                  name="rating"
                  checked={filters.minRating === null}
                  onChange={() => updateFilters({ minRating: null })}
                />
                Any rating
              </label>
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-title">Availability</div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={filters.inStock}
                onChange={(e) => updateFilters({ inStock: e.target.checked })}
              />
              In stock only
            </label>
          </div>

          <button
            className="btn btn-primary btn-block"
            onClick={() => setMobileFiltersOpen(false)}
            style={{ marginTop: '0.5rem' }}
          >
            <Check size={15} /> Show results
          </button>
        </aside>

        {mobileFiltersOpen && <div className="drawer-overlay" onClick={() => setMobileFiltersOpen(false)} />}

        {/* ------------------------------------------------------- results */}
        <div>
          <div className="shop-toolbar">
            <span className="shop-count">
              {loading
                ? 'Loading…'
                : result
                  ? `${result.total} product${result.total === 1 ? '' : 's'}${filters.q ? ` for “${filters.q}”` : ''}`
                  : ''}
            </span>
          </div>

          {loading && <ProductGridSkeleton count={12} />}

          {!loading && error && (
            <ErrorState
              title="Could not load products"
              message="The catalog service is unreachable. Please try again."
              onRetry={() => updateFilters({})}
            />
          )}

          {!loading && !error && result && result.items.length === 0 && (
            <EmptyState
              icon={<X size={28} />}
              title="Nothing matches those filters"
              description="Try widening your price range, clearing brands, or searching for something else."
              action={
                <button className="btn btn-outline" onClick={clearAll}>
                  Clear all filters
                </button>
              }
            />
          )}

          {!loading && !error && result && result.items.length > 0 && (
            <>
              <div className="product-grid fade-up">
                {result.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              <Pagination
                page={result.page}
                pages={result.pages}
                onChange={(page) => updateFilters({ page }, false)}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
