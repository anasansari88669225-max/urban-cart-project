import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

export async function subscribeToNewsletter(email: string): Promise<'subscribed' | 'already-subscribed' | 'reactivated'> {
  const existing = await query<{ unsubscribed_at: Date | null }>(
    `SELECT unsubscribed_at FROM newsletter_subscribers WHERE email = $1`,
    [email],
  );
  if (existing.rows.length > 0) {
    if (existing.rows[0].unsubscribed_at === null) return 'already-subscribed';
    await query(
      `UPDATE newsletter_subscribers SET unsubscribed_at = NULL, subscribed_at = now() WHERE email = $1`,
      [email],
    );
    return 'reactivated';
  }
  await query(`INSERT INTO newsletter_subscribers (email) VALUES ($1)`, [email]);
  return 'subscribed';
}

export async function adminListSubscribers(page: number, limit: number) {
  const safeLimit = Math.min(500, Math.max(1, limit));
  const offset = (Math.max(1, page) - 1) * safeLimit;
  const result = await query<{
    email: string;
    subscribed_at: Date;
    unsubscribed_at: Date | null;
    total_count: number;
  }>(
    `SELECT email, subscribed_at, unsubscribed_at, COUNT(*) OVER() AS total_count
     FROM newsletter_subscribers
     ORDER BY subscribed_at DESC
     LIMIT $1 OFFSET $2`,
    [safeLimit, offset],
  );
  const total = result.rows.length ? Number(result.rows[0].total_count ?? 0) : 0;
  return {
    items: result.rows.map((r) => ({
      email: r.email,
      subscribedAt: r.subscribed_at.toISOString(),
      unsubscribedAt: r.unsubscribed_at ? r.unsubscribed_at.toISOString() : null,
    })),
    total,
    page: Math.max(1, page),
    pages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function createContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<void> {
  await query(
    `INSERT INTO contact_messages (name, email, subject, message) VALUES ($1, $2, $3, $4)`,
    [input.name, input.email, input.subject, input.message],
  );
}

export async function adminListContactMessages(page: number, limit: number) {
  const safeLimit = Math.min(100, Math.max(1, limit));
  const offset = (Math.max(1, page) - 1) * safeLimit;
  const result = await query<{
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    status: string;
    created_at: Date;
    total_count: number;
  }>(
    `SELECT id, name, email, subject, message, status, created_at, COUNT(*) OVER() AS total_count
     FROM contact_messages
     ORDER BY created_at DESC
     LIMIT $1 OFFSET $2`,
    [safeLimit, offset],
  );
  const total = result.rows.length ? Number(result.rows[0].total_count ?? 0) : 0;
  return {
    items: result.rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      subject: r.subject,
      message: r.message,
      status: r.status,
      createdAt: r.created_at.toISOString(),
    })),
    total,
    page: Math.max(1, page),
    pages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}

export async function adminSetMessageStatus(messageId: string, status: 'read' | 'archived' | 'new'): Promise<void> {
  const result = await query(
    `UPDATE contact_messages SET status = $2 WHERE id = $1::uuid RETURNING id`,
    [messageId, status],
  );
  if (result.rows.length === 0) throw AppError.notFound('Message not found.');
}
