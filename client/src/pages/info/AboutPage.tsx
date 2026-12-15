import { Building2, PackageCheck, Sparkles, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { openAssistant } from '../../components/ai/AssistantWidget';

export default function AboutPage() {
  return (
    <div className="container section-tight">
      <div className="info-page">
        <span className="eyebrow">About Urban Cart</span>
        <h1>Curated tech for people who move fast</h1>
        <p className="info-lede">
          Urban Cart started with a simple frustration: buying good electronics
          online means wading through endless near-identical listings, inflated
          specs and reviews you cannot trust. We built the store we wanted to
          shop at — a tight, honest catalog with an AI assistant that actually
          knows the shelves.
        </p>

        <div className="stat-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', marginBottom: '2.5rem' }}>
          <div className="card stat-card">
            <span className="stat-label">
              <PackageCheck size={14} /> Catalog
            </span>
            <span className="stat-value">Hand-picked</span>
            <span className="stat-foot">Every product tested by our team</span>
          </div>
          <div className="card stat-card">
            <span className="stat-label">
              <Building2 size={14} /> Based
            </span>
            <span className="stat-value">City-first</span>
            <span className="stat-foot">Gear chosen for apartment life and commutes</span>
          </div>
          <div className="card stat-card">
            <span className="stat-label">
              <Users size={14} /> Customers
            </span>
            <span className="stat-value">Community</span>
            <span className="stat-foot">Verified reviews from real purchasers</span>
          </div>
          <div className="card stat-card">
            <span className="stat-label">
              <Sparkles size={14} /> Assistant
            </span>
            <span className="stat-value">Grounded AI</span>
            <span className="stat-foot">Recommendations backed by live stock</span>
          </div>
        </div>

        <h2>What we sell</h2>
        <p>
          Seven categories, no filler: audio, computers, phones &amp; tablets,
          wearables, cameras &amp; drones, gaming and smart home. We would rather
          stock 30 excellent products than 30,000 mediocre ones. Every listing
          carries full specifications, real availability and honest pricing —
          no phantom discounts, no bait-and-switch.
        </p>

        <h2>Why an AI assistant?</h2>
        <p>
          Aria, our Gemini-powered assistant, is connected straight to our
          catalog database. Ask for <em>“headphones under $100 for gaming”</em>{' '}
          and she searches the actual inventory, checks stock and comes back
          with real options and prices — never invented products. If something
          is out of stock, she says so and offers in-stock alternatives.
          <button className="btn btn-outline btn-sm" style={{ marginLeft: '0.75rem' }} onClick={openAssistant}>
            <Sparkles size={14} /> Try asking Aria
          </button>
        </p>

        <h2>How we treat you</h2>
        <ul>
          <li>Cash on delivery — inspect before you pay.</li>
          <li>Free shipping over $75, flat $6.99 below that.</li>
          <li>30-day, no-questions returns.</li>
          <li>Reviews are only marked “verified purchase” when they really are.</li>
        </ul>

        <h2>Get in touch</h2>
        <p>
          Questions about an order, a product or a partnership? Visit the{' '}
          <Link to="/contact">contact page</Link> — a human answers every
          message within one business day.
        </p>
      </div>
    </div>
  );
}
