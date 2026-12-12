import type { Product } from '@/types';
import { getProductSlug } from './product-slug';

const DEFAULT_AUTH_REDIRECT = '/products';

export function getSafeAuthRedirect(path: string | null | undefined) {
  if (!path || !path.startsWith('/') || path.startsWith('//') || path.includes('\\')) {
    return DEFAULT_AUTH_REDIRECT;
  }

  try {
    const target = new URL(path, 'https://commercial.local');
    return target.origin === 'https://commercial.local'
      ? `${target.pathname}${target.search}${target.hash}`
      : DEFAULT_AUTH_REDIRECT;
  } catch {
    return DEFAULT_AUTH_REDIRECT;
  }
}

export function getCartLoginUrl(product: Product, quantity: number) {
  if (!Number.isInteger(product.id) || product.id < 1 || !Number.isInteger(quantity) || quantity < 1) {
    throw new Error('Cart login redirect requires a valid product and quantity');
  }

  const returnQuery = new URLSearchParams({
    addToCart: '1',
    quantity: String(quantity),
  });
  const redirect = `/products/${getProductSlug(product)}?${returnQuery.toString()}`;
  const loginQuery = new URLSearchParams({
    intent: 'cart',
    redirect,
  });

  return `/login?${loginQuery.toString()}`;
}
