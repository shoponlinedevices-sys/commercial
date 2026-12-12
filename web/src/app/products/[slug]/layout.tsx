import type { Metadata } from 'next';
import { GATEWAY_URL, PRODUCTS_BASE_URL } from '@/lib/api-config';
import { getSiteUrl } from '@/lib/site-config';
import type { Product } from '@/types';
import { getProductSlug } from '@/lib/product-slug';

type Props = {
  params: { slug: string };
  children: React.ReactNode;
};

async function getProduct(slug: string): Promise<Product | null> {
  try {
    const isLegacyId = /^\d+$/.test(slug);
    const baseUrl = (isLegacyId ? PRODUCTS_BASE_URL : GATEWAY_URL).replace(/\/+$/, '');
    const endpoint = isLegacyId
      ? `/products/${encodeURIComponent(slug)}`
      : '/products';
    const response = await fetch(`${baseUrl}${endpoint}`, {
      next: { revalidate: 3600 },
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (isLegacyId) return data as Product;

    const products = (data as { products?: Product[] }).products;
    return products?.find((product) => getProductSlug(product) === slug) ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProduct(params.slug);
  if (!product) {
    return {
      title: 'Không tìm thấy sản phẩm',
      robots: { index: false, follow: false },
    };
  }

  const canonical = `/products/${getProductSlug(product)}`;
  const description = product.description?.trim()
    || `Mua ${product.name} tại Commercial.`;

  return {
    title: product.name,
    description,
    alternates: { canonical },
    openGraph: {
      type: 'website',
      locale: 'vi_VN',
      url: canonical,
      title: product.name,
      description,
      images: product.image ? [{ url: product.image, alt: product.name }] : undefined,
    },
  };
}

export default async function ProductLayout({ params, children }: Props) {
  const product = await getProduct(params.slug);
  const siteUrl = getSiteUrl();

  if (!product) return children;

  const productUrl = `${siteUrl}/products/${getProductSlug(product)}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || undefined,
    sku: product.sku || undefined,
    image: product.image ? [product.image] : undefined,
    url: productUrl,
    category: product.category || undefined,
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'VND',
      price: product.price,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {children}
    </>
  );
}
