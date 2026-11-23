import { seedProducts } from './data.js';

const key = 'tvc-state-v1';
const initial = () => ({
  products: seedProducts,
  cart: [],
  orders: [],
  customRequests: [],
  payments: [],
  announcement: 'NEW DESIGNS. NEW EXPRESSIONS.',
  user: null,
});

export function getState() {
  try { return { ...initial(), ...JSON.parse(localStorage.getItem(key) || '{}') }; }
  catch { return initial(); }
}
export function setState(mutator) {
  const state = getState();
  const next = mutator(state) || state;
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}
export function addToCart(item) {
  return setState((state) => {
    const found = state.cart.find((entry) => entry.productId === item.productId && entry.size === item.size && entry.colour === item.colour);
    if (found) found.quantity += item.quantity;
    else state.cart.push({ ...item, id: crypto.randomUUID() });
    return state;
  });
}
export const updateCart = (id, quantity) => setState((state) => ({ ...state, cart: state.cart.map((item) => item.id === id ? { ...item, quantity: Math.max(1, Number(quantity) || 1) } : item) }));
export const removeFromCart = (id) => setState((state) => ({ ...state, cart: state.cart.filter((item) => item.id !== id) }));
export const clearCart = () => setState((state) => ({ ...state, cart: [] }));
export const saveOrder = (order) => setState((state) => ({ ...state, orders: [...state.orders, order] }));
export const saveCustomRequest = (request) => setState((state) => ({ ...state, customRequests: [...state.customRequests, request] }));
export const saveProduct = (product) => setState((state) => ({ ...state, products: state.products.some((item) => item.id === product.id) ? state.products.map((item) => item.id === product.id ? product : item) : [...state.products, product] }));
export const setAnnouncement = (announcement) => setState((state) => ({ ...state, announcement }));
export const setUser = (user) => setState((state) => ({ ...state, user }));
export const signOut = () => setUser(null);
export const orderReference = (orderCount) => `TVG-${new Date().getFullYear()}-${String(orderCount + 1).padStart(4, '0')}`;
