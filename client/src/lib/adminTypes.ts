export interface AdminOverview {
  totalOrders: number;
  totalRevenue: number;
  totalProducts: number;
  totalCustomers: number;
  pendingOrders: number;
  lowStockCount: number;
  averageOrderValue: number;
  revenueByDay: { date: string; revenue: number; orders: number }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    customerName: string;
    total: number;
    status: string;
    placedAt: string;
  }[];
  lowStockProducts: { id: string; name: string; slug: string; stockQuantity: number; threshold: number }[];
}

export interface AdminProductRow {
  id: string;
  slug: string;
  name: string;
  brand: string;
  price: number;
  basePrice: number;
  discountPercentage: number;
  rating: number;
  reviewCount: number;
  stockQuantity: number;
  inStock: boolean;
  isActive: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  categoryName: string;
  categorySlug: string;
  imageUrl: string | null;
  tags: string[];
}

export interface AdminListResult<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
}

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  status: string;
  total: number;
  contactName: string;
  itemCount: number;
  placedAt: string;
}

export interface AdminCustomerRow {
  id: string;
  email: string;
  fullName: string | null;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
}

export interface AdminReviewRow {
  id: string;
  productName: string;
  productSlug: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  isApproved: boolean;
  createdAt: string;
}

export interface AdminSubscriberRow {
  email: string;
  subscribedAt: string;
  unsubscribedAt: string | null;
}

export interface AdminMessageRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
] as const;

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  position: number;
  productCount: number;
}
