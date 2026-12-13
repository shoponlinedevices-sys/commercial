import { apiClient } from '../lib/api-client';
import { GATEWAY_URL, PRODUCTS_BASE_URL } from '../lib/api-config';
import { Product, ProductCategory, AdBanner } from '../types';
import { getProductSlug } from '../lib/product-slug';

export const productService = {
  async getProducts(category?: string, limit?: number): Promise<Product[]> {
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (limit !== undefined) params.set('limit', String(limit));
    const query = params.toString();
    const endpoint = query ? `/products?${query}` : '/products';
    const response = await apiClient.get<{ products: Product[]; total: number }>(endpoint, GATEWAY_URL);
    return response.products || [];
  },

  async getFeaturedProductImages(): Promise<Product[]> {
    const response = await apiClient.get<{ products: Product[]; total: number }>('/products/featured-images', GATEWAY_URL);
    if (!Array.isArray(response?.products)) {
      throw new Error('Invalid response while loading featured product images');
    }

    return response.products;
  },

  async getProductsGroupedByCategory(): Promise<ProductCategory[]> {
    const response = await apiClient.get<ProductCategory[] | { categories: ProductCategory[] }>('/products/grouped-by-category', GATEWAY_URL);
    const categories = Array.isArray(response) ? response : response?.categories;

    if (!Array.isArray(categories)) {
      throw new Error('Invalid response while loading products grouped by category');
    }

    return categories.map((category) => ({
      ...category,
      products: Array.isArray(category.products) ? category.products : [],
    }));
  },

  async getProduct(id: number): Promise<Product> {
    return await apiClient.get<Product>(`/products/${id}`, PRODUCTS_BASE_URL);
  },

  async getProductBySlug(slug: string): Promise<Product> {
    const products = await this.getProducts();
    const product = products.find((item) => getProductSlug(item) === slug);
    if (!product) {
      throw new Error(`Product not found for slug: ${slug}`);
    }

    return product;
  },

  async getAds(): Promise<AdBanner[]> {
    return await apiClient.get<AdBanner[]>('/ads', PRODUCTS_BASE_URL);
  },

  async searchProducts(query: string): Promise<Product[]> {
    const response = await apiClient.get<{ products: Product[]; total: number }>(`/products?search=${encodeURIComponent(query)}`, PRODUCTS_BASE_URL);
    return response.products || [];
  },
};
