import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/format';
import type { Profile } from '../../lib/types';

export default function ProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api<Profile>('/auth/me', {
        method: 'PATCH',
        body: { fullName, phone },
      });
      await refreshProfile();
      toast('Profile updated', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update profile', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!profile) return null;

  return (
    <div className="card" style={{ padding: '1.75rem', maxWidth: 560 }}>
      <h2 style={{ fontSize: '1.15rem', marginBottom: '1rem' }}>Profile</h2>
      <p className="small muted" style={{ marginBottom: '1.5rem' }}>
        Signed in as <strong>{profile.email}</strong> since {formatDate(profile.createdAt)}.
      </p>

      <form onSubmit={save}>
        <div className="field">
          <label htmlFor="profile-name">Full name</label>
          <input
            id="profile-name"
            className="input"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your name"
            minLength={2}
          />
        </div>
        <div className="field">
          <label htmlFor="profile-phone">Phone</label>
          <input
            id="profile-phone"
            className="input"
            value={phone ?? ''}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+1 555 010 1234"
          />
        </div>
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save changes'}
        </button>
      </form>
    </div>
  );
}
