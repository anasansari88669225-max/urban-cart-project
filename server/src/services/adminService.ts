import { query, toNumber } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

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

export async function getAdminOverview(): Promise<AdminOverview> {
  const [totals, revenueSeries, recentOrders, lowStock] = await Promise.all([
    query<{
      total_orders: number;
      paid_orders: number;
      total_revenue: string | null;
      average_order_value: string | null;
      total_products: number;
      total_customers: number;
      pending_orders: number;
      low_stock_count: number;
    }>(
      `SELECT
         COUNT(*)::int AS total_orders,
         COUNT(*) FILTER (WHERE status <> 'cancelled')::int AS paid_orders,
         SUM(total) FILTER (WHERE status <> 'cancelled')::text AS total_revenue,
         AVG(total) FILTER (WHERE status <> 'cancelled')::text AS average_order_value,
         (SELECT COUNT(*)::int FROM products WHERE is_active) AS total_products,
         (SELECT COUNT(*)::int FROM profiles WHERE is_admin = false) AS total_customers,
         COUNT(*) FILTER (WHERE status IN ('pending', 'confirmed', 'processing'))::int AS pending_orders,
         (SELECT COUNT(*)::int FROM inventory i WHERE i.stock_quantity <= i.low_stock_threshold) AS low_stock_count
       FROM orders`,
    ),
    query<{ date: string; revenue: string; orders: number }>(
      `SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
              COALESCE(SUM(o.total) FILTER (WHERE o.status <> 'cancelled'), 0)::text AS revenue,
              COUNT(o.id)::int AS orders
       FROM generate_series(current_date - interval '13 days', current_date, interval '1 day') AS d(day)
       LEFT JOIN orders o ON date_trunc('day', o.placed_at) = d.day
       GROUP BY d.day
       ORDER BY d.day ASC`,
    ),
    query<{
      id: string;
      order_number: string;
      contact_name: string;
      total: string;
      status: string;
      placed_at: Date;
    }>(
      `SELECT o.id, o.order_number, o.contact_name, o.total, o.status, o.placed_at
       FROM orders o ORDER BY o.placed_at DESC LIMIT 8`,
    ),
    query<{ id: string; name: string; slug: string; stock_quantity: number; threshold: number }>(
      `SELECT p.id, p.name, p.slug, i.stock_quantity, i.low_stock_threshold AS threshold
       FROM products p
       JOIN inventory i ON i.product_id = p.id
       WHERE p.is_active AND i.stock_quantity <= i.low_stock_threshold
       ORDER BY i.stock_quantity ASC
       LIMIT 10`,
    ),
  ]);

  const t = totals.rows[0];
  return {
    totalOrders: t.total_orders,
    totalRevenue: toNumber(t.total_revenue),
    totalProducts: t.total_products,
    totalCustomers: t.total_customers,
    pendingOrders: t.pending_orders,
    lowStockCount: t.low_stock_count,
    averageOrderValue: toNumber(t.average_order_value),
    revenueByDay: revenueSeries.rows.map((r) => ({
      date: r.date,
      revenue: toNumber(r.revenue),
      orders: r.orders,
    })),
    recentOrders: recentOrders.rows.map((r) => ({
      id: r.id,
      orderNumber: r.order_number,
      customerName: r.contact_name,
      total: toNumber(r.total),
      status: r.status,
      placedAt: r.placed_at.toISOString(),
    })),
    lowStockProducts: lowStock.rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      stockQuantity: r.stock_quantity,
      threshold: r.threshold,
    })),
  };
}

export async function adminListCustomers(q: string | undefined, page: number, limit: number) {
  const conditions = ['p.is_admin = false'];
  const params: unknown[] = [];
  const push = (v: unknown): string => {
    params.push(v);
    return `$${params.length}`;
  };
  if (q && q.trim()) {
    const like = push(`%${q.trim()}%`);
    conditions.push(`(p.full_name ILIKE ${like} OR p.email ILIKE ${like})`);
  }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const safeLimit = Math.min(100, Math.max(1, limit));
  const offset = (Math.max(1, page) - 1) * safeLimit;

  const result = await query<{
    id: string;
    email: string;
    full_name: string | null;
    created_at: Date;
    order_count: number;
    total_spent: string | null;
    total_count: number;
  }>(
    `SELECT p.id, p.email, p.full_name, p.created_at,
            COUNT(o.id)::int AS order_count,
            COALESCE(SUM(o.total) FILTER (WHERE o.status <> 'cancelled'), 0)::text AS total_spent,
            COUNT(*) OVER() AS total_count
     FROM profiles p
     LEFT JOIN orders o ON o.user_id = p.id
     ${where}
     GROUP BY p.id
     ORDER BY p.created_at DESC
     LIMIT ${push(safeLimit)} OFFSET ${push(offset)}`,
    params,
  );
  const total = result.rows.length ? Number(result.rows[0].total_count ?? 0) : 0;
  return {
    items: result.rows.map((r) => ({
      id: r.id,
      email: r.email,
      fullName: r.full_name,
      createdAt: r.created_at.toISOString(),
      orderCount: r.order_count,
      totalSpent: toNumber(r.total_spent),
    })),
    total,
    page: Math.max(1, page),
    pages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function adminGetCustomer(customerId: string) {
  const profile = await query<{ id: string; email: string; full_name: string | null; created_at: Date }>(
    `SELECT id, email, full_name, created_at FROM profiles WHERE id = $1::uuid AND is_admin = false`,
    [customerId],
  );
  if (profile.rows.length === 0) throw AppError.notFound('Customer not found.');
  const orders = await query<{
    id: string;
    order_number: string;
    status: string;
    total: string;
    placed_at: Date;
  }>(
    `SELECT id, order_number, status, total, placed_at FROM orders
     WHERE user_id = $1 ORDER BY placed_at DESC`,
    [customerId],
  );
  return {
    id: profile.rows[0].id,
    email: profile.rows[0].email,
    fullName: profile.rows[0].full_name,
    createdAt: profile.rows[0].created_at.toISOString(),
    orders: orders.rows.map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      total: toNumber(o.total),
      placedAt: o.placed_at.toISOString(),
    })),
  };
}
