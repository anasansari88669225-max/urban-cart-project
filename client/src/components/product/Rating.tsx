import { Star, StarHalf } from 'lucide-react';

interface RatingProps {
  value: number;
  count?: number;
  size?: number;
  showValue?: boolean;
}

export default function Rating({ value, count, size = 14, showValue = true }: RatingProps) {
  const fullStars = Math.floor(value);
  const halfStar = value - fullStars >= 0.4 && value - fullStars < 0.9;
  const rounded = value - fullStars >= 0.9 ? fullStars + 1 : fullStars;

  return (
    <span className="rating-stars" aria-label={`Rated ${value.toFixed(1)} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => {
        if (i < rounded) return <Star key={i} size={size} fill="currentColor" strokeWidth={0} />;
        if (i === rounded && halfStar) {
          return (
            <span key={i} style={{ display: 'inline-flex' }}>
              <StarHalf size={size} fill="currentColor" strokeWidth={0} />
            </span>
          );
        }
        return <Star key={i} size={size} className="off" fill="currentColor" strokeWidth={0} />;
      })}
      {showValue && <span className="rating-value">{value > 0 ? value.toFixed(1) : '—'}</span>}
      {count !== undefined && (
        <span className="rating-value" style={{ color: 'var(--text-faint)', fontWeight: 400 }}>
          ({count})
        </span>
      )}
    </span>
  );
}
