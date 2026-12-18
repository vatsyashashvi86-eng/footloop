import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);
const EMPTY = { items: [], itemCount: 0, subtotal: 0, canCheckout: false };

// The cart lives in the database (per user). This keeps a copy in React so the navbar badge,
// product page, cart and checkout all stay in sync. Every cart API call returns the fresh cart.
export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(EMPTY);
  const [ready, setReady] = useState(false); // true once the first load for this user finished

  const refresh = useCallback(async () => {
    const d = await api.get('/cart');
    setCart(d.cart);
    return d.cart;
  }, []);

  useEffect(() => {
    if (!user) { setCart(EMPTY); setReady(false); return undefined; }
    let active = true;
    setReady(false);
    api.get('/cart')
      .then((d) => active && setCart(d.cart))
      .catch(() => {})
      .finally(() => active && setReady(true));
    return () => { active = false; };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = useCallback(async (productSizeId, quantity = 1) => {
    const d = await api.post('/cart', { productSizeId, quantity });
    setCart(d.cart);
    return d.cart;
  }, []);

  const setQuantity = useCallback(async (lineId, quantity) => {
    const d = await api.patch(`/cart/${lineId}`, { quantity });
    setCart(d.cart);
  }, []);

  const remove = useCallback(async (lineId) => {
    const d = await api.del(`/cart/${lineId}`);
    setCart(d.cart);
  }, []);

  const reset = useCallback(() => setCart(EMPTY), []);

  const value = useMemo(
    () => ({ cart, ready, itemCount: cart.itemCount, refresh, add, setQuantity, remove, reset }),
    [cart, ready, refresh, add, setQuantity, remove, reset]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
