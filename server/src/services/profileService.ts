import { query } from '../db/pool.js';
import { AppError } from '../utils/AppError.js';

export interface ProfileInfo {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  isAdmin: boolean;
  createdAt: string;
}

export async function getProfile(userId: string): Promise<ProfileInfo> {
  const result = await query<{
    id: string;
    email: string;
    full_name: string | null;
    phone: string | null;
    is_admin: boolean;
    created_at: Date;
  }>(
    `SELECT id, email, full_name, phone, is_admin, created_at FROM profiles WHERE id = $1`,
    [userId],
  );
  if (result.rows.length === 0) throw AppError.notFound('Profile not found.');
  const r = result.rows[0];
  return {
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    phone: r.phone,
    isAdmin: r.is_admin,
    createdAt: r.created_at.toISOString(),
  };
}

export async function updateProfile(
  userId: string,
  input: { fullName?: string; phone?: string },
): Promise<ProfileInfo> {
  const result = await query<{
    id: string;
    email: string;
    full_name: string | null;
    phone: string | null;
    is_admin: boolean;
    created_at: Date;
  }>(
    `UPDATE profiles SET
       full_name = COALESCE($2, full_name),
       phone = COALESCE($3, phone)
     WHERE id = $1
     RETURNING id, email, full_name, phone, is_admin, created_at`,
    [userId, input.fullName ?? null, input.phone ?? null],
  );
  if (result.rows.length === 0) throw AppError.notFound('Profile not found.');
  const r = result.rows[0];
  return {
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    phone: r.phone,
    isAdmin: r.is_admin,
    createdAt: r.created_at.toISOString(),
  };
}

/** Promote an existing account to administrator (used by npm run make-admin). */
export async function setAdminByEmail(email: string, isAdmin: boolean): Promise<void> {
  const result = await query(
    `UPDATE profiles SET is_admin = $2 WHERE email = $1 RETURNING id`,
    [email.toLowerCase(), isAdmin],
  );
  if (result.rows.length === 0) {
    throw AppError.notFound(
      'No profile found for that email. The user must sign in at least once first.',
    );
  }
}
