import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api } from '../lib/api';
import type { WishlistProduct } from '../lib/types';
import { useAuth } from './AuthContext';

interface WishlistContextValue {
  items: WishlistProduct[];
  productIds: Set<string>;
  loading: boolean;
  /** Toggle for signed-in users; guests get a nudge to sign in. */
  toggle: (productId: string) => Promise<'added' | 'removed' | 'auth-required'>;
  remove: (productId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [items, setItems] = useState<WishlistProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const isAuthenticated = Boolean(session?.user);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      setItems(await api<WishlistProduct[]>('/wishlist'));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const toggle = useCallback(
    async (productId: string): Promise<'added' | 'removed' | 'auth-required'> => {
      if (!isAuthenticated) return 'auth-required';
      const result = await api<{ inWishlist: boolean }>(`/wishlist/toggle/${productId}`, {
        method: 'POST',
      });
      await refresh();
      return result.inWishlist ? 'added' : 'removed';
    },
    [isAuthenticated, refresh],
  );

  const remove = useCallback(
    async (productId: string) => {
      const item = items.find((i) => i.productId === productId);
      if (!item) return;
      await api(`/wishlist/toggle/${productId}`, { method: 'POST' });
      await refresh();
    },
    [items, refresh],
  );

  const productIds = useMemo(() => new Set(items.map((i) => i.productId)), [items]);

  const value = useMemo(
    () => ({ items, productIds, loading, toggle, remove, refresh }),
    [items, productIds, loading, toggle, remove, refresh],
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
