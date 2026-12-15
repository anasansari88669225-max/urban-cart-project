import { query } from '../src/db/pool.js';
import { asAdmin, asAlice, asBob, asGuest } from './harness';

async function getProductId(slug: string): Promise<string> {
  const res = await query<{ id: string }>(`SELECT id FROM products WHERE slug = $1`, [slug]);
  return res.rows[0].id;
}

describe('Reviews', () => {
  let driftBuds: string;

  beforeAll(async () => {
    driftBuds = await getProductId('sonique-drift-buds-2');
  });

  it('lets a signed-in customer review a product', async () => {
    const res = await asAlice().post(`/api/reviews/product/${driftBuds}`, {
      rating: 4,
      title: 'Great for the price',
      body: 'Bought these for my commute and the ANC is surprisingly good.',
    });
    expect(res.status).toBe(201);
    const data = res.body.data;
    expect(data.review.rating).toBe(4);
    expect(data.review.authorName).toBe('Alice Customer');
    expect(data.review.verifiedPurchase).toBe(false); // Alice has not bought these
    expect(data.productReviewCount).toBeGreaterThanOrEqual(4); // seeded + new
    expect(data.productRating).toBeGreaterThan(0);
  });

  it('blocks duplicate reviews by the same user', async () => {
    const res = await asAlice().post(`/api/reviews/product/${driftBuds}`, {
      rating: 5,
      title: 'again',
      body: 'twice is a pattern',
    });
    expect(res.status).toBe(409);
  });

  it('rejects invalid ratings', async () => {
    const res = await asBob().post(`/api/reviews/product/${driftBuds}`, {
      rating: 9,
      body: 'too many stars',
    });
    expect(res.status).toBe(400);
  });

  it('marks reviews from actual purchasers as verified', async () => {
    // Self-contained: Alice places her own order for the Field Speaker first,
    // so this test does not depend on other test files.
    const fieldSpeaker = await getProductId('meridian-field-speaker-2');
    const order = await asAlice().post('/api/orders', {
      items: [{ productId: fieldSpeaker, quantity: 1 }],
      shipping: {
        contactName: 'Alice Customer',
        contactEmail: 'alice@urbancart.test',
        contactPhone: '+1 555 010 1000',
        line1: '55 Test Lane',
        city: 'Testville',
        state: 'NY',
        postalCode: '10001',
        country: 'United States',
      },
      paymentMethod: 'cod',
    });
    expect(order.status).toBe(201);

    const res = await asAlice().post(`/api/reviews/product/${fieldSpeaker}`, {
      rating: 5,
      title: 'Picnic approved',
      body: 'Took it to the park and it filled the whole terrace with sound.',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.review.verifiedPurchase).toBe(true);

    // And Bob, who has not bought it, gets an unverified review.
    const bobReview = await asBob().post(`/api/reviews/product/${fieldSpeaker}`, {
      rating: 4,
      title: 'Heard it at a friend’s place',
      body: 'Sounded great in the living room, only tested it briefly though.',
    });
    expect(bobReview.status).toBe(201);
    expect(bobReview.body.data.review.verifiedPurchase).toBe(false);
  });

  it('keeps the product aggregate in sync with the trigger', async () => {
    const res = await asGuest().get('/api/products/sonique-drift-buds-2');
    const product = res.body.data;
    expect(product.reviews.length).toBe(4); // 3 seeded + Alice
    const avg =
      product.reviews.reduce((sum: number, r: { rating: number }) => sum + r.rating, 0) /
      product.reviews.length;
    expect(product.rating).toBeCloseTo(avg, 2);
  });

  it('lets admins moderate reviews', async () => {
    const list = await asAdmin().get('/api/admin/reviews');
    expect(list.status).toBe(200);
    // Target a specific review: Alice's field speaker review.
    const target = list.body.data.items.find(
      (r: { authorName: string; productSlug: string }) =>
        r.authorName === 'Alice Customer' && r.productSlug === 'meridian-field-speaker-2',
    );
    expect(target).toBeTruthy();

    const hide = await asAdmin().patch(`/api/admin/reviews/${target.id}`, { isApproved: false });
    expect(hide.status).toBe(200);

    const hidden = await asGuest().get('/api/products/meridian-field-speaker-2');
    expect(
      hidden.body.data.reviews.some((r: { authorName: string }) => r.authorName === 'Alice Customer'),
    ).toBe(false);

    const restore = await asAdmin().patch(`/api/admin/reviews/${target.id}`, { isApproved: true });
    expect(restore.status).toBe(200);
  });
});

describe('Wishlist', () => {
  let haloAir: string;

  beforeAll(async () => {
    haloAir = await getProductId('sonique-halo-air-headphones');
  });

  it('toggles products on the wishlist', async () => {
    const add = await asBob().post(`/api/wishlist/toggle/${haloAir}`);
    expect(add.status).toBe(201);
    expect(add.body.data.inWishlist).toBe(true);

    const list = await asBob().get('/api/wishlist');
    expect(list.body.data.length).toBe(1);
    expect(list.body.data[0].product.slug).toBe('sonique-halo-air-headphones');
    expect(list.body.data[0].product.price).toBeGreaterThan(0);

    const remove = await asBob().post(`/api/wishlist/toggle/${haloAir}`);
    expect(remove.body.data.inWishlist).toBe(false);
    const empty = await asBob().get('/api/wishlist');
    expect(empty.body.data.length).toBe(0);
  });

  it('requires authentication', async () => {
    const res = await asGuest().get('/api/wishlist');
    expect(res.status).toBe(401);
  });
});

describe('Addresses', () => {
  it('creates, defaults and deletes addresses', async () => {
    const first = await asBob().post('/api/addresses', {
      label: 'Home',
      recipientName: 'Bob Buyer',
      phone: '+1 555 010 2000',
      line1: '12 Bob Street',
      city: 'Testville',
      state: 'NY',
      postalCode: '10002',
      country: 'United States',
      isDefault: true,
    });
    expect(first.status).toBe(201);
    expect(first.body.data.isDefault).toBe(true); // first address auto-defaults

    const second = await asBob().post('/api/addresses', {
      label: 'Office',
      recipientName: 'Bob Buyer',
      phone: '+1 555 010 2001',
      line1: '99 Work Avenue',
      line2: 'Floor 3',
      city: 'Testville',
      state: 'NY',
      postalCode: '10003',
      country: 'United States',
      isDefault: false,
    });
    expect(second.status).toBe(201);
    expect(second.body.data.isDefault).toBe(false);

    const makeDefault = await asBob().patch(`/api/addresses/${second.body.data.id}/default`);
    expect(makeDefault.status).toBe(200);
    const defaults = makeDefault.body.data.filter((a: { isDefault: boolean }) => a.isDefault);
    expect(defaults.length).toBe(1);
    expect(defaults[0].label).toBe('Office');

    const remove = await asBob().delete(`/api/addresses/${first.body.data.id}`);
    expect(remove.status).toBe(200);
    // Deleting the only remaining non-default promotes the last one to default.
    expect(remove.body.data.filter((a: { isDefault: boolean }) => a.isDefault).length).toBe(1);
  });

  it('validates address payloads', async () => {
    const res = await asBob().post('/api/addresses', {
      recipientName: 'X',
      phone: '1',
      line1: 'no',
      city: '',
      state: 'N',
      postalCode: '',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('BAD_REQUEST');
  });
});

describe('Profile', () => {
  it('returns the caller profile', async () => {
    const res = await asAlice().get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('alice@urbancart.test');
    expect(res.body.data.fullName).toBe('Alice Customer');
    expect(res.body.data.isAdmin).toBe(false);
  });

  it('updates the profile', async () => {
    const res = await asAlice().patch('/api/auth/me', {
      fullName: 'Alice C. Customer',
      phone: '+1 555 010 1234',
    });
    expect(res.status).toBe(200);
    expect(res.body.data.fullName).toBe('Alice C. Customer');
    expect(res.body.data.phone).toBe('+1 555 010 1234');
  });

  it('401s without a token', async () => {
    const res = await asGuest().get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});
