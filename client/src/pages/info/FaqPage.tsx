import { ChevronDown } from 'lucide-react';

const FAQS: { q: string; a: string }[] = [
  {
    q: 'How does cash on delivery work?',
    a: 'You place the order without paying anything online. When the courier delivers, you inspect the package and pay in cash. If anything looks wrong, you can refuse the delivery on the spot at no cost.',
  },
  {
    q: 'What are your shipping fees?',
    a: 'Shipping is free on orders of $75 or more. Below that, a flat $6.99 applies. All orders are dispatched within 1 business day from our warehouse.',
  },
  {
    q: 'How long does delivery take?',
    a: 'City addresses typically receive orders in 1–3 business days; regional addresses can take up to 5. You will get an email with a courier contact when your order ships.',
  },
  {
    q: 'Can I trust the AI assistant’s recommendations?',
    a: 'Yes — Aria is connected directly to our product database. She can only recommend products that exist in the catalog, at their current prices, and she checks stock before suggesting anything. If an item is unavailable she will say so and offer in-stock alternatives.',
  },
  {
    q: 'How do reviews get the “Verified purchase” badge?',
    a: 'Automatically. When you write a review, we check whether your account has a non-cancelled order containing that product. There is no way to buy the badge, and unverified reviews are clearly labelled.',
  },
  {
    q: 'What is your return policy?',
    a: '30 days, no questions asked. If you are not happy with a product, return it in its original condition for a full refund. See the return policy page for the fine print.',
  },
  {
    q: 'Can I change or cancel my order after placing it?',
    a: 'While the order is in “confirmed” or “processing” status, contact us and we will adjust or cancel it free of charge. Once it ships you can still refuse the delivery or use the 30-day return window.',
  },
  {
    q: 'Do you restock sold-out items?',
    a: 'Most of our catalog returns within 1–2 weeks. Ask Aria to check availability, and use the wishlist (the heart icon) to save items — we keep wishlist data so you can be first back when stock lands.',
  },
  {
    q: 'Is my data safe?',
    a: 'We store your account and orders in Supabase with row-level security: your private records are only ever visible to you (and to our support team when you ask for help). We never sell personal data. See the privacy policy for details.',
  },
  {
    q: 'Do you offer gift cards?',
    a: 'Not yet — it is on the roadmap. Meanwhile, the wishlist makes a great gift list: share your wishlist items with friends and family.',
  },
];

export default function FaqPage() {
  return (
    <div className="container section-tight">
      <div className="info-page">
        <span className="eyebrow">FAQ</span>
        <h1>Frequently asked questions</h1>
        <p className="info-lede">
          Quick answers about ordering, delivery, payments and the AI assistant.
          Can’t find yours? <a href="/contact">Contact us</a>.
        </p>

        {FAQS.map((faq) => (
          <details key={faq.q} className="faq-item">
            <summary>
              {faq.q}
              <ChevronDown size={17} />
            </summary>
            <p className="faq-answer" style={{ margin: 0 }}>
              {faq.a}
            </p>
          </details>
        ))}
      </div>
    </div>
  );
}
