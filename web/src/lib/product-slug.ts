import type { Product } from '@/types';

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function getProductSlug(product: Pick<Product, 'name' | 'sku'>) {
  const name = slugify(product.name) || 'san-pham';
  const sku = product.sku ? slugify(product.sku) : '';
  return sku ? `${name}-${sku}` : name;
}
