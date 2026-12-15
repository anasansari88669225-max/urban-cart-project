import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="container section">
      <div className="empty-state">
        <span className="empty-icon">
          <Compass size={30} />
        </span>
        <h2>Page not found</h2>
        <p>The page you are looking for does not exist or has moved.</p>
        <Link to="/" className="btn btn-primary">
          Back to the storefront
        </Link>
      </div>
    </div>
  );
}
