/** Shared API types used by both the backend services and the client. */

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

export interface CartLine {
  itemId: string;
  productId: string;
  slug: string;
  name: string;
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

export interface OrderSummaryRow {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  itemCount: number;
  placedAt: string;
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
