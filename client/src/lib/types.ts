/** Shared client-side types (mirrors the backend API contracts). */

export interface ProductCard {
  id: string;
  slug: string;
  name: string;
  brand: string;
  basePrice: number;
  discountPercentage: number;
  price: number;
  rating: number;
  reviewCount: number;
  salesCount: number;
  stockQuantity: number;
  inStock: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  categoryName: string;
  categorySlug: string;
  imageUrl: string | null;
  tags: string[];
  /** Included by the batch lookup (compare tray / AI cards). */
  specs?: { label: string; value: string }[];
}

export interface ProductReview {
  id: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface ProductDetail extends ProductCard {
  description: string;
  specs: { label: string; value: string }[];
  images: { url: string; alt: string }[];
  reviews: ProductReview[];
  related: ProductCard[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  position: number;
  productCount: number;
}

export interface Facets {
  brands: string[];
  priceRange: { min: number; max: number };
  categories: Category[];
}

export interface ProductSearchResult {
  items: ProductCard[];
  total: number;
  page: number;
  pages: number;
}

export interface HomePageCollections {
  featured: ProductCard[];
  trending: ProductCard[];
  bestSellers: ProductCard[];
  newArrivals: ProductCard[];
}

export interface CartLine {
  /** Server cart line id (absent for guest carts, which key by productId). */
  itemId?: string;
  productId: string;
  name: string;
  slug: string;
  brand: string;
  imageUrl: string | null;
  unitPrice: number;
  basePrice: number;
  quantity: number;
  stockQuantity: number;
  lineTotal: number;
  available: boolean;
}

export interface CartSummary {
  items: CartLine[];
  itemCount: number;
  subtotal: number;
  availableCount: number;
}

export interface Address {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
  createdAt: string;
}

export interface OrderSummaryRow {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  itemCount: number;
  placedAt: string;
}

export interface PlacedOrder {
  id: string;
  orderNumber: string;
  subtotal: number;
  shippingFee: number;
  total: number;
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  shipping: {
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  notes: string | null;
  placedAt: string;
  items: {
    id: string;
    productId: string | null;
    name: string;
    slug: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }[];
}

export interface Profile {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  isAdmin: boolean;
  createdAt: string;
}

export interface WishlistProduct {
  productId: string;
  addedAt: string;
  product: ProductCard;
}

export interface ChatProductChip {
  id: string;
  slug: string;
  name: string;
  brand: string;
  price: number;
  imageUrl: string | null;
  inStock: boolean;
  rating: number;
  reviewCount: number;
}

export interface ChatTurnResult {
  conversationId: string;
  reply: string;
  products: ChatProductChip[];
  mode: 'ai' | 'fallback-no-key' | 'fallback-error';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  products?: ChatProductChip[];
}

export interface ConversationSummary {
  id: string;
  title: string;
  updatedAt: string;
}

export interface ApiErrorShape {
  code: string;
  message: string;
  details?: unknown;
}
