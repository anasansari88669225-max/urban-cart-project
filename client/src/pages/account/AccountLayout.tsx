import { Heart, MapPin, Package, User } from 'lucide-react';
import { NavLink, Outlet } from 'react-router-dom';

const NAV = [
  { to: '/account', label: 'Profile', icon: User, end: true },
  { to: '/account/orders', label: 'Orders', icon: Package, end: false },
  { to: '/account/wishlist', label: 'Wishlist', icon: Heart, end: false },
  { to: '/account/addresses', label: 'Addresses', icon: MapPin, end: false },
];

export default function AccountLayout() {
  return (
    <div className="container section-tight">
      <h1 style={{ marginBottom: '1.75rem' }}>My account</h1>
      <div className="account-layout">
        <nav className="account-nav" aria-label="Account">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              <item.icon size={17} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
