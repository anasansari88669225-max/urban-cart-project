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
import type { ProductCard } from '../lib/types';

const COMPARE_KEY = 'uc_compare_v1';
const MAX_COMPARE = 4;

interface CompareContextValue {
  ids: string[];
  products: ProductCard[];
  has: (productId: string) => boolean;
  toggle: (productId: string) => void;
  remove: (productId: string) => void;
  clear: () => void;
  full: boolean;
  openModal: () => void;
  closeModal: () => void;
  modalOpen: boolean;
}

const CompareContext = createContext<CompareContextValue | null>(null);

export function CompareProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(COMPARE_KEY);
      const parsed = raw ? (JSON.parse(raw) as string[]) : [];
      return Array.isArray(parsed) ? parsed.slice(0, MAX_COMPARE) : [];
    } catch {
      return [];
    }
  });
  const [products, setProducts] = useState<ProductCard[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(COMPARE_KEY, JSON.stringify(ids));
    if (ids.length === 0) {
      setProducts([]);
      setModalOpen(false);
      return;
    }
    let cancelled = false;
    api<ProductCard[]>('/products/batch', { method: 'POST', body: { ids } })
      .then((cards) => {
        if (!cancelled) setProducts(cards);
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      });
    return () => {
      cancelled = true;
    };
  }, [ids]);

  const toggle = useCallback(
    (productId: string) => {
      setIds((current) => {
        if (current.includes(productId)) {
          return current.filter((id) => id !== productId);
        }
        if (current.length >= MAX_COMPARE) return current;
        return [...current, productId];
      });
    },
    [],
  );

  const remove = useCallback((productId: string) => {
    setIds((current) => current.filter((id) => id !== productId));
  }, []);

  const clear = useCallback(() => setIds([]), []);
  const has = useCallback((productId: string) => ids.includes(productId), [ids]);

  const value = useMemo(
    () => ({
      ids,
      products,
      has,
      toggle,
      remove,
      clear,
      full: ids.length >= MAX_COMPARE,
      openModal: () => setModalOpen(true),
      closeModal: () => setModalOpen(false),
      modalOpen,
    }),
    [ids, products, has, toggle, remove, clear, modalOpen],
  );

  return <CompareContext.Provider value={value}>{children}</CompareContext.Provider>;
}

export function useCompare(): CompareContextValue {
  const ctx = useContext(CompareContext);
  if (!ctx) throw new Error('useCompare must be used within CompareProvider');
  return ctx;
}
