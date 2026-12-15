import { useState } from 'react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';

export default function NewsletterForm() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const subscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const result = await api<{ message: string }>('/newsletter/subscribe', {
        method: 'POST',
        body: { email },
      });
      toast(result.message, 'success');
      setEmail('');
      setDone(true);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not subscribe', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="newsletter-form" onSubmit={subscribe}>
      <input
        className="input"
        type="email"
        required
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        aria-label="Email address"
      />
      <button className="btn btn-primary" type="submit" disabled={busy || done}>
        {done ? 'Subscribed ✓' : busy ? 'Signing up…' : 'Subscribe'}
      </button>
    </form>
  );
}
