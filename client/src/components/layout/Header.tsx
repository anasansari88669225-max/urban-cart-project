import {
  Heart,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { useWishlist } from '../../context/WishlistContext';

export function BrandMark() {
  return (
    <Link to="/" className="brand" aria-label="Urban Cart home">
      <span className="brand-mark">
        <ShoppingBag />
      </span>
      URBAN&nbsp;CART
    </Link>
  );
}

export default function Header() {
  const { profile, signOut } = useAuth();
  const { itemCount } = useCart();
  const { items: wishlistItems } = useWishlist();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname, location.search]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/shop?q=${encodeURIComponent(q)}` : '/shop');
  };

  const handleSignOut = async () => {
    await signOut();
    toast('Signed out. See you soon!', 'info');
    navigate('/');
  };

  const navLinks = [
    { to: '/shop', label: 'Shop' },
    { to: '/about', label: 'About' },
    { to: '/contact', label: 'Contact' },
    { to: '/faq', label: 'FAQ' },
  ];

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <BrandMark />

          <nav className="primary-nav" aria-label="Primary">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={location.pathname === link.to ? 'active' : ''}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <form className="header-search" onSubmit={submitSearch} role="search">
            <Search size={16} className="search-icon" />
            <input
              type="search"
              placeholder="Search products…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search products"
            />
          </form>

          <div className="header-actions">
            <Link to="/wishlist" className="icon-btn" aria-label="Wishlist">
              <Heart size={20} />
              {profile && wishlistItems.length > 0 && (
                <span className="count-badge">{wishlistItems.length}</span>
              )}
            </Link>
            <Link to="/cart" className="icon-btn" aria-label="Shopping cart">
              <ShoppingBag size={19} />
              {itemCount > 0 && <span className="count-badge">{itemCount}</span>}
            </Link>
            <Link
              to={profile ? '/account' : '/login'}
              className="icon-btn"
              aria-label={profile ? 'My account' : 'Sign in'}
            >
              <User size={20} />
            </Link>
            {profile?.isAdmin && (
              <Link to="/admin" className="icon-btn" aria-label="Admin dashboard">
                <LayoutDashboard size={19} />
              </Link>
            )}
            <button
              className="icon-btn menu-toggle"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <>
          <div className="drawer-overlay" onClick={() => setDrawerOpen(false)} />
          <aside className="mobile-drawer" aria-label="Mobile menu">
            <div className="drawer-head">
              <BrandMark />
              <button className="icon-btn" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
                <Menu size={22} />
              </button>
            </div>

            <form className="header-search" style={{ margin: '1rem', display: 'flex' }} onSubmit={submitSearch}>
              <Search size={16} className="search-icon" />
              <input
                type="search"
                placeholder="Search products…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search products"
              />
            </form>

            <nav className="drawer-nav" aria-label="Mobile">
              <span className="drawer-section-label">Shop</span>
              {navLinks.map((link) => (
                <Link key={link.to} to={link.to} className={location.pathname === link.to ? 'active' : ''}>
                  {link.label}
                </Link>
              ))}

              <span className="drawer-section-label">Account</span>
              {profile ? (
                <>
                  <Link to="/account">
                    <User size={17} /> {profile.fullName ?? profile.email}
                  </Link>
                  <Link to="/account/orders">
                    <Package size={17} /> My orders
                  </Link>
                  <Link to="/wishlist">
                    <Heart size={17} /> Wishlist
                  </Link>
                  {profile.isAdmin && (
                    <Link to="/admin">
                      <LayoutDashboard size={17} /> Admin dashboard
                    </Link>
                  )}
                  <button
                    className="drawer-nav-a btn btn-ghost"
                    style={{ justifyContent: 'flex-start', color: 'var(--red-600)' }}
                    onClick={handleSignOut}
                  >
                    <LogOut size={17} /> Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login">
                    <User size={17} /> Sign in
                  </Link>
                  <Link to="/register">Create account</Link>
                </>
              )}
            </nav>

            <div className="drawer-footer">
              <p className="small muted" style={{ margin: 0 }}>
                Cash on delivery · Free shipping over $75 · 30-day returns
              </p>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
