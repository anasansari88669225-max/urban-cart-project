import { asAdmin, asGuest } from './harness';

describe('Product APIs', () => {
  it('lists products with pagination', async () => {
    const res = await asGuest().get('/api/products?page=1&limit=12');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.items.length).toBe(12);
    expect(res.body.data.total).toBe(31);
    expect(res.body.data.pages).toBe(3);
    for (const item of res.body.data.items) {
      expect(item.price).toBeGreaterThan(0);
      expect(typeof item.inStock).toBe('boolean');
      expect(item.imageUrl).toMatch(/^\/images\/products\/.+\.jpg$/);
    }
  });

  it('filters by search query', async () => {
    const res = await asGuest().get('/api/products?q=headphones');
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBeGreaterThanOrEqual(2);
    for (const item of res.body.data.items) {
      const haystack = `${item.name} ${item.brand} ${item.tags.join(' ')}`.toLowerCase();
      expect(haystack).toContain('headphon');
    }
  });

  it('filters by category', async () => {
    const res = await asGuest().get('/api/products?category=audio');
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(5);
    for (const item of res.body.data.items) {
      expect(item.categorySlug).toBe('audio');
    }
  });

  it('filters by brand and price range together', async () => {
    const res = await asGuest().get(
      '/api/products?brands=Sonique&minPrice=100&maxPrice=250&inStock=true',
    );
    expect(res.status).toBe(200);
    for (const item of res.body.data.items) {
      expect(item.brand).toBe('Sonique');
      expect(item.price).toBeGreaterThanOrEqual(100);
      expect(item.price).toBeLessThanOrEqual(250);
      expect(item.inStock).toBe(true);
    }
  });

  it('sorts by price ascending', async () => {
    const res = await asGuest().get('/api/products?sort=price_asc&limit=31');
    const prices = res.body.data.items.map((i: { price: number }) => i.price);
    const sorted = [...prices].sort((a: number, b: number) => a - b);
    expect(prices).toEqual(sorted);
  });

  it('applies rating filter', async () => {
    const res = await asGuest().get('/api/products?minRating=4.5&limit=31');
    expect(res.status).toBe(200);
    for (const item of res.body.data.items) {
      expect(item.rating).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('rejects an invalid sort key', async () => {
    const res = await asGuest().get('/api/products?sort=hack');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });

  it('returns facets (brands, price range, categories)', async () => {
    const res = await asGuest().get('/api/products/facets');
    expect(res.status).toBe(200);
    expect(res.body.data.brands.length).toBeGreaterThanOrEqual(8);
    expect(res.body.data.priceRange.min).toBeGreaterThan(0);
    expect(res.body.data.priceRange.max).toBeGreaterThan(1000);
    expect(res.body.data.categories.length).toBe(7);
    expect(res.body.data.categories.find((c: { slug: string }) => c.slug === 'audio').productCount).toBe(5);
  });

  it('returns homepage collections with product cards', async () => {
    const res = await asGuest().get('/api/products/home');
    expect(res.status).toBe(200);
    expect(res.body.data.featured.length).toBeGreaterThan(0);
    expect(res.body.data.trending.length).toBeGreaterThan(0);
    expect(res.body.data.bestSellers.length).toBeGreaterThan(0);
    expect(res.body.data.newArrivals.length).toBeGreaterThan(0);
  });

  it('returns product details with images, specs, reviews and related', async () => {
    const res = await asGuest().get('/api/products/sonique-halo-pro-anc-headphones');
    expect(res.status).toBe(200);
    const product = res.body.data;
    expect(product.name).toBe('Sonique Halo Pro ANC Headphones');
    expect(product.price).toBeCloseTo(279 * 0.8, 2);
    expect(product.images.length).toBe(3);
    expect(product.images[0].alt).toContain('Sonique Halo Pro');
    expect(product.specs.length).toBeGreaterThanOrEqual(5);
    expect(product.reviews.length).toBeGreaterThanOrEqual(2);
    expect(product.related.length).toBeGreaterThan(0);
    expect(product.related.every((r: { categorySlug: string }) => r.categorySlug === 'audio')).toBe(true);
  });

  it('404s for unknown product slugs', async () => {
    const res = await asGuest().get('/api/products/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('batch-looks-up products by ids (guest cart / compare support)', async () => {
    const list = await asGuest().get('/api/products?limit=5');
    const ids = list.body.data.items.map((i: { id: string }) => i.id);
    const res = await asGuest().post('/api/products/batch', { ids });
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(5);
    expect(res.body.data[0].specs.length).toBeGreaterThan(0);
  });

  it('lists categories with product counts', async () => {
    const res = await asGuest().get('/api/categories');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(7);
    const audio = res.body.data.find((c: { slug: string }) => c.slug === 'audio');
    expect(audio.productCount).toBe(5);
    expect(audio.imageUrl).toMatch(/^\/images\/categories\/audio\.jpg$/);
  });

  it('reports health with a connected database', async () => {
    const res = await asGuest().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.database).toBe('connected');
    expect(res.body.data.ai.enabled).toBe(false);
  });

  it('blocks admin endpoints for anonymous callers', async () => {
    const res = await asGuest().get('/api/admin/overview');
    expect(res.status).toBe(401);
  });

  it('gives admins working product admin list endpoints', async () => {
    const res = await asAdmin().get('/api/admin/products?limit=5');
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(31);
  });
});
