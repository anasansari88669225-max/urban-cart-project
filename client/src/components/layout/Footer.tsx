import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import type { ReactNode } from 'react';

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h4>{title}</h4>
      <ul className="footer-links">{children}</ul>
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link to="/" className="brand" aria-label="Urban Cart home">
              <span className="brand-mark">
                <ShoppingBag />
              </span>
              URBAN&nbsp;CART
            </Link>
            <p className="footer-about">
              Premium tech and lifestyle goods, curated for city life — with an AI
              assistant that only recommends what is actually in stock.
            </p>
          </div>

          <FooterColumn title="Shop">
            <li><Link to="/shop">All products</Link></li>
            <li><Link to="/shop?sort=newest">New arrivals</Link></li>
            <li><Link to="/shop?sort=bestselling">Best sellers</Link></li>
            <li><Link to="/shop?inStock=true">In stock now</Link></li>
          </FooterColumn>

          <FooterColumn title="Company">
            <li><Link to="/about">About us</Link></li>
            <li><Link to="/contact">Contact</Link></li>
            <li><Link to="/faq">FAQ</Link></li>
          </FooterColumn>

          <FooterColumn title="Support">
            <li><Link to="/shipping-policy">Shipping policy</Link></li>
            <li><Link to="/return-policy">Return policy</Link></li>
            <li><Link to="/privacy-policy">Privacy policy</Link></li>
            <li><Link to="/terms">Terms &amp; conditions</Link></li>
          </FooterColumn>
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Urban Cart. A demo storefront.</span>
          <div className="footer-meta">
            <span className="pay">COD</span>
            <span className="pay">USD</span>
            <span className="pay">SUPABASE</span>
            <span className="pay">GEMINI</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
