import type { ReactNode } from 'react';

interface PolicySection {
  heading: string;
  body: ReactNode;
}

const POLICIES: Record<string, { title: string; lede: string; sections: PolicySection[] }> = {
  shipping: {
    title: 'Shipping policy',
    lede: 'How we pack, dispatch and deliver your orders, and what it costs.',
    sections: [
      {
        heading: 'Dispatch time',
        body: (
          <p>
            Orders placed before 14:00 local time are dispatched the same
            business day; later orders go out the next morning. You receive an
            email with your order number the moment the order is confirmed, and
            a second email when the courier collects it.
          </p>
        ),
      },
      {
        heading: 'Delivery times',
        body: (
          <table>
            <thead>
              <tr>
                <th>Destination</th>
                <th>Business days</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>City center addresses</td>
                <td>1–2</td>
              </tr>
              <tr>
                <td>Greater metro area</td>
                <td>2–3</td>
              </tr>
              <tr>
                <td>Regional addresses</td>
                <td>3–5</td>
              </tr>
            </tbody>
          </table>
        ),
      },
      {
        heading: 'Fees',
        body: (
          <p>
            Shipping is <strong>free on orders of $75 or more</strong>. Below
            that a flat fee of <strong>$6.99</strong> applies, regardless of
            package weight. The fee — and any remaining amount to free
            shipping — is always shown in your cart before you check out.
          </p>
        ),
      },
      {
        heading: 'Cash on delivery',
        body: (
          <p>
            All orders ship with cash-on-delivery payment. The courier contacts
            you by phone before arriving. Please have the exact amount ready if
            possible — couriers carry limited change. If you are unavailable,
            the courier retries once, then the parcel returns to us and the
            order is cancelled at no cost.
          </p>
        ),
      },
      {
        heading: 'Damaged or missing parcels',
        body: (
          <p>
            Inspect the package before paying. If a parcel arrives damaged, or
            does not arrive within the windows above, contact us within 14 days
            and we will replace or refund the order.
          </p>
        ),
      },
    ],
  },
  returns: {
    title: 'Return policy',
    lede: '30 days, no drama. Here are the details.',
    sections: [
      {
        heading: 'The short version',
        body: (
          <p>
            You have <strong>30 days from delivery</strong> to return any
            product for a full refund. Items should be in original condition
            with their packaging and accessories. Contact us first so we can
            arrange the pickup — you never pay for return shipping on defective
            goods.
          </p>
        ),
      },
      {
        heading: 'What qualifies',
        body: (
          <ul>
            <li>Any product purchased from Urban Cart within the last 30 days.</li>
            <li>Original packaging and all included accessories.</li>
            <li>Products with normal signs of use — we do not nitpick.</li>
          </ul>
        ),
      },
      {
        heading: 'What does not qualify',
        body: (
          <ul>
            <li>Items damaged by misuse, liquids or unauthorized repairs.</li>
            <li>Products with removed serial numbers.</li>
            <li>Hygiene-related items (ear tips, in-ear products) once the seal is broken — unless defective.</li>
          </ul>
        ),
      },
      {
        heading: 'Refund timing',
        body: (
          <p>
            Once the return reaches our warehouse we inspect it within 2
            business days. Refunds are issued to your original payment method
            (or in cash if you paid on delivery) within 5 business days of
            inspection. You get an email at every step.
          </p>
        ),
      },
      {
        heading: 'Warranty',
        body: (
          <p>
            Beyond the 30-day window, all products carry a{' '}
            <strong>12-month warranty</strong> against manufacturing defects,
            handled directly by our team — no dealing with distant
            manufacturers.
          </p>
        ),
      },
    ],
  },
  privacy: {
    title: 'Privacy policy',
    lede: 'What we store, why we store it, and the controls you have.',
    sections: [
      {
        heading: 'Data we collect',
        body: (
          <ul>
            <li><strong>Account data</strong> — name, email, phone (optional) via Supabase Auth.</li>
            <li><strong>Order data</strong> — items, prices, shipping addresses, order status.</li>
            <li><strong>Chat data</strong> — messages you send to the AI assistant, so conversations can continue.</li>
            <li><strong>Usage data</strong> — anonymous, aggregated request logs for performance and security.</li>
          </ul>
        ),
      },
      {
        heading: 'How we use it',
        body: (
          <p>
            To fulfil orders, provide support, remember your cart and wishlist,
            and improve the store. Marketing emails are opt-in only (the
            newsletter) and every one contains an unsubscribe link.
          </p>
        ),
      },
      {
        heading: 'How we protect it',
        body: (
          <p>
            Data lives in Supabase PostgreSQL with row-level security enabled on
            every table: your private records are only accessible by you and by
            our team when you ask for help. Passwords are hashed by Supabase
            Auth — we never see them. All traffic to our servers is encrypted
            over HTTPS. Our AI assistant runs on Google’s Gemini API on the
            server side; your chat messages are sent to it to generate replies,
            but never your password or payment details (we do not store any).
          </p>
        ),
      },
      {
        heading: 'Your controls',
        body: (
          <ul>
            <li>Export or delete your account data at any time — contact us.</li>
            <li>Unsubscribe from the newsletter in one click.</li>
            <li>Delete AI chat history from the assistant panel at any time.</li>
          </ul>
        ),
      },
      {
        heading: 'Cookies',
        body: (
          <p>
            We use a single session cookie for keeping you signed in, and
            local storage on your device for the guest cart and chat session
            id. No third-party tracking cookies, no ad networks.
          </p>
        ),
      },
    ],
  },
  terms: {
    title: 'Terms & conditions',
    lede: 'The agreement between you and Urban Cart when you use this store.',
    sections: [
      {
        heading: '1. About this store',
        body: (
          <p>
            Urban Cart is a demonstration e-commerce platform. Products,
            prices and availability are provided for evaluation purposes;
            orders are fulfilled within the scope of the demo. By placing an
            order you accept these terms.
          </p>
        ),
      },
      {
        heading: '2. Accounts',
        body: (
          <p>
            You are responsible for keeping your account credentials safe. We
            may suspend accounts used for fraud, abuse or exploitation of the
            service. Administrative access is granted only by Urban Cart and
            cannot be self-assigned by customers.
          </p>
        ),
      },
      {
        heading: '3. Orders and payment',
        body: (
          <p>
            All prices are in US dollars and include applicable taxes. We
            currently support cash on delivery: the order total is collected by
            the courier at delivery. Placing an order is an offer to purchase;
            the contract is formed when the order is confirmed by our system
            and stock is reserved for you.
          </p>
        ),
      },
      {
        heading: '4. AI assistant',
        body: (
          <p>
            The AI shopping assistant provides guidance based on live catalog
            data, but its suggestions are informational and do not constitute
            a binding offer. In case of discrepancies, the product page and
            order confirmation are authoritative. The assistant can never
            place orders on your behalf.
          </p>
        ),
      },
      {
        heading: '5. Intellectual property',
        body: (
          <p>
            The Urban Cart name, design and original content belong to us.
            Product names and brands belong to their respective owners.
            Product photography is used for demonstration purposes and remains
            the property of its creators.
          </p>
        ),
      },
      {
        heading: '6. Liability',
        body: (
          <p>
            Our liability for any order is limited to the amount paid for that
            order. We are not liable for indirect damages. Nothing in these
            terms limits your statutory consumer rights.
          </p>
        ),
      },
      {
        heading: '7. Changes',
        body: (
          <p>
            We may update these terms; the current version is always available
            on this page with its revision date. Continued use of the store
            after changes means you accept them.
          </p>
        ),
      },
    ],
  },
};

export default function PolicyPage({ page }: { page: 'shipping' | 'returns' | 'privacy' | 'terms' }) {
  const policy = POLICIES[page];
  return (
    <div className="container section-tight">
      <div className="info-page">
        <span className="eyebrow">Legal</span>
        <h1>{policy.title}</h1>
        <p className="info-lede">{policy.lede}</p>
        <p className="small muted">Last updated: December 2026</p>
        {policy.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body}
          </section>
        ))}
      </div>
    </div>
  );
}
