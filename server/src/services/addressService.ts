import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

export interface AddressInput {
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

interface AddressRow {
  id: string;
  label: string;
  recipient_name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: boolean;
  created_at: Date;
}

function mapAddress(r: AddressRow) {
  return {
    id: r.id,
    label: r.label,
    recipientName: r.recipient_name,
    phone: r.phone,
    line1: r.line1,
    line2: r.line2,
    city: r.city,
    state: r.state,
    postalCode: r.postal_code,
    country: r.country,
    isDefault: r.is_default,
    createdAt: r.created_at.toISOString(),
  };
}

export async function listAddresses(userId: string) {
  const result = await query<AddressRow>(
    `SELECT * FROM addresses WHERE user_id = $1 ORDER BY is_default DESC, created_at DESC`,
    [userId],
  );
  return result.rows.map(mapAddress);
}

export async function createAddress(userId: string, input: AddressInput) {
  return withTransactionInsert(userId, input);
}

async function withTransactionInsert(userId: string, input: AddressInput) {
  if (input.isDefault) {
    await query(`UPDATE addresses SET is_default = false WHERE user_id = $1`, [userId]);
  }
  const existingCount = await query<{ count: number }>(
    `SELECT COUNT(*)::int AS count FROM addresses WHERE user_id = $1`,
    [userId],
  );
  const makeDefault = input.isDefault || existingCount.rows[0].count === 0;

  const result = await query<AddressRow>(
    `INSERT INTO addresses (user_id, label, recipient_name, phone, line1, line2, city, state, postal_code, country, is_default)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      userId, input.label, input.recipientName, input.phone, input.line1, input.line2 ?? null,
      input.city, input.state, input.postalCode, input.country, makeDefault,
    ],
  );
  return mapAddress(result.rows[0]);
}

export async function setDefaultAddress(userId: string, addressId: string): Promise<void> {
  const result = await query(
    `UPDATE addresses SET is_default = (id = $2::uuid)
     WHERE user_id = $1 AND EXISTS (SELECT 1 FROM addresses WHERE id = $2::uuid AND user_id = $1)
     RETURNING id`,
    [userId, addressId],
  );
  if (result.rows.length === 0) throw AppError.notFound('Address not found.');
}

export async function deleteAddress(userId: string, addressId: string): Promise<void> {
  const result = await query(
    `DELETE FROM addresses WHERE user_id = $1 AND id = $2::uuid RETURNING id`,
    [userId, addressId],
  );
  if (result.rows.length === 0) throw AppError.notFound('Address not found.');

  // Keep exactly one default if possible.
  const remaining = await query<{ id: string }>(
    `SELECT id FROM addresses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [userId],
  );
  if (remaining.rows.length > 0) {
    await query(`UPDATE addresses SET is_default = true WHERE id = $1`, [remaining.rows[0].id]);
  }
}
