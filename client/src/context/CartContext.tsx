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
import type { CartLine, CartSummary, ProductCard } from '../lib/types';
import { useAuth } from './AuthContext';

const GUEST_CART_KEY = 'uc_guest_cart_v1';

interface GuestCartItem {
  productId: string;
  quantity: number;
}

interface CartContextValue {
  items: CartLine[];
  itemCount: number;
  subtotal: number;
  loading: boolean;
  busyProductId: string | null;
  addItem: (productId: string, quantity?: number) => Promise<boolean>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  refresh: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

function readGuestCart(): GuestCartItem[] {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as GuestCartItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((i) => typeof i.productId === 'string' && Number.isInteger(i.quantity));
  } catch {
    return [];
  }
}

function writeGuestCart(items: GuestCartItem[]): void {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

/** Normalize a catalog card into a cart line with live stock and price. */
function cardToLine(card: ProductCard, quantity: number): CartLine {
  return {
    productId: card.id,
    name: card.name,
    slug: card.slug,
    brand: card.brand,
    imageUrl: card.imageUrl,
    unitPrice: card.price,
    basePrice: card.basePrice,
    quantity: Math.min(quantity, card.stockQuantity > 0 ? card.stockQuantity : 99),
    stockQuantity: card.stockQuantity,
    lineTotal: Math.round(card.price * quantity * 100) / 100,
    available: card.inStock,
  };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [items, setItems] = useState<CartLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const isAuthenticated = Boolean(session?.user);

  const loadGuestCart = useCallback(async () => {
    const guestItems = readGuestCart();
    if (guestItems.length === 0) {
      setItems([]);
      return;
    }
    try {
      const cards = await api<ProductCard[]>('/products/batch', {
        method: 'POST',
        body: { ids: guestItems.map((i) => i.productId) },
      });
      const byId = new Map(cards.map((c) => [c.id, c]));
      const lines = guestItems
        .map((item) => {
          const card = byId.get(item.productId);
          return card ? cardToLine(card, item.quantity) : null;
        })
        .filter((l): l is CartLine => l !== null)
        // Drop products the guest can no longer have (deleted/inactive).
        .filter((l) => l.available || l.stockQuantity > 0 || l.quantity <= l.stockQuantity);
      setItems(lines);
    } catch {
      // Network error — keep whatever we have.
    }
  }, []);

  const loadServerCart = useCallback(async () => {
    try {
      const data = await api<CartSummary>('/cart');
      setItems(data.items);
    } catch {
      setItems([]);
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    if (isAuthenticated) {
      await loadServerCart();
    } else {
      await loadGuestCart();
    }
    setLoading(false);
  }, [isAuthenticated, loadGuestCart, loadServerCart]);

  // Initial load + merge the guest cart into the account on first sign-in.
  useEffect(() => {
    if (!isAuthenticated) {
      void refresh();
      return;
    }
    const guestItems = readGuestCart();
    const merge = async () => {
      if (guestItems.length > 0) {
        try {
          await api('/cart/merge', {
            method: 'POST',
            body: { items: guestItems },
          });
          writeGuestCart([]);
        } catch {
          // Merge is best-effort; the server cart still loads below.
        }
      }
      await refresh();
    };
    void merge();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const addItem = useCallback(
    async (productId: string, quantity = 1) => {
      setBusyProductId(productId);
      try {
        if (isAuthenticated) {
          const data = await api<CartSummary>('/cart/items', {
            method: 'POST',
            body: { productId, quantity },
          });
          setItems(data.items);
        } else {
          const current = readGuestCart();
          const existing = current.find((i) => i.productId === productId);
          const nextQuantity = Math.min((existing?.quantity ?? 0) + quantity, 99);
          const next = existing
            ? current.map((i) => (i.productId === productId ? { ...i, quantity: nextQuantity } : i))
            : [...current, { productId, quantity }];
          writeGuestCart(next);
          await loadGuestCart();
        }
        return true;
      } catch (err) {
        throw err instanceof Error ? err : new Error('Could not add to cart');
      } finally {
        setBusyProductId(null);
      }
    },
    [isAuthenticated, loadGuestCart],
  );

  const updateQuantity = useCallback(
    async (productId: string, quantity: number) => {
      setBusyProductId(productId);
      try {
        if (isAuthenticated) {
          const line = items.find((i) => i.productId === productId);
          if (!line) return;
          if (!line.itemId) {
            // Server line id missing — reload to stay in sync.
            await loadServerCart();
            return;
          }
          const data = await api<CartSummary>(`/cart/items/${line.itemId}`, {
            method: 'PATCH',
            body: { quantity },
          });
          setItems(data.items);
        } else {
          const next = readGuestCart().map((i) =>
            i.productId === productId ? { ...i, quantity } : i,
          );
          writeGuestCart(next);
          await loadGuestCart();
        }
      } finally {
        setBusyProductId(null);
      }
    },
    [isAuthenticated, items, loadGuestCart, loadServerCart],
  );

  const removeItem = useCallback(
    async (productId: string) => {
      setBusyProductId(productId);
      try {
        if (isAuthenticated) {
          const line = items.find((i) => i.productId === productId);
          if (!line?.itemId) {
            await loadServerCart();
            return;
          }
          const data = await api<CartSummary>(`/cart/items/${line.itemId}`, { method: 'DELETE' });
          setItems(data.items);
        } else {
          writeGuestCart(readGuestCart().filter((i) => i.productId !== productId));
          await loadGuestCart();
        }
      } finally {
        setBusyProductId(null);
      }
    },
    [isAuthenticated, items, loadGuestCart, loadServerCart],
  );

  const clearCart = useCallback(async () => {
    if (isAuthenticated) {
      await api<CartSummary>('/cart', { method: 'DELETE' });
      setItems([]);
    } else {
      writeGuestCart([]);
      setItems([]);
    }
  }, [isAuthenticated]);

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = Math.round(items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100) / 100;

  const value = useMemo(
    () => ({
      items,
      itemCount,
      subtotal,
      loading,
      busyProductId,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      refresh,
    }),
    [items, itemCount, subtotal, loading, busyProductId, addItem, updateQuantity, removeItem, clearCart, refresh],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
