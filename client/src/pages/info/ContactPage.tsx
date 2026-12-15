import { Clock, Mail, MapPin, Phone, Send } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';

export default function ContactPage() {
  const { toast } = useToast();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await api<{ message: string }>('/contact', { method: 'POST', body: form });
      toast(result.message, 'success');
      setSent(true);
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not send the message.';
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container section-tight">
      <div className="info-page" style={{ maxWidth: 960 }}>
        <span className="eyebrow">Contact</span>
        <h1>We reply within one business day</h1>
        <p className="info-lede">
          Order questions, product advice, wholesale or press — send it over. A
          real person reads every message.
        </p>

        <div className="contact-layout">
          <form className="card" style={{ padding: '1.75rem' }} onSubmit={submit}>
            {sent && (
              <div className="form-banner success">
                Message sent — thank you! We will get back to you shortly.
              </div>
            )}
            {error && <div className="form-banner error">{error}</div>}

            <div className="form-row">
              <div className="field">
                <label htmlFor="c-name">Your name</label>
                <input id="c-name" className="input" required minLength={2} value={form.name} onChange={set('name')} placeholder="Alex Rivera" />
              </div>
              <div className="field">
                <label htmlFor="c-email">Email</label>
                <input id="c-email" className="input" required type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" />
              </div>
            </div>
            <div className="field">
              <label htmlFor="c-subject">Subject</label>
              <input id="c-subject" className="input" required minLength={3} value={form.subject} onChange={set('subject')} placeholder="Order #UC-… / Product question" />
            </div>
            <div className="field">
              <label htmlFor="c-message">Message</label>
              <textarea id="c-message" className="textarea" required rows={6} minLength={10} maxLength={4000} value={form.message} onChange={set('message')} placeholder="How can we help?" />
            </div>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              <Send size={15} /> {busy ? 'Sending…' : 'Send message'}
            </button>
          </form>

          <div className="contact-side">
            <div className="contact-line">
              <Mail size={18} />
              <span>
                <strong>Email</strong>
                hello@urbancart.demo
              </span>
            </div>
            <div className="contact-line">
              <Phone size={18} />
              <span>
                <strong>Phone</strong>
                +1 (555) 010-2040 — Mon–Fri, 9:00–17:00
              </span>
            </div>
            <div className="contact-line">
              <MapPin size={18} />
              <span>
                <strong>Showroom</strong>
                128 Canal Street, Suite 4, New York, NY
              </span>
            </div>
            <div className="contact-line" style={{ borderBottom: 'none' }}>
              <Clock size={18} />
              <span>
                <strong>Response time</strong>
                Under one business day, usually much faster
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
