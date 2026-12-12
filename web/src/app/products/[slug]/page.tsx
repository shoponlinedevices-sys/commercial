'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { productService } from '@/services/product.service';
import { Product } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ShoppingCart, ArrowLeft, Loader2, Minus, Plus } from 'lucide-react';
import Header from '@/components/Header';
import { formatVnd } from '@/lib/formatters';
import Image from 'next/image';
import { recordViewEvent } from '@/lib/view-tracking';
import { getCartLoginUrl } from '@/lib/auth-redirect';
import { getProductSlug } from '@/lib/product-slug';

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const { addToCart: addProductToCart } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [purchaseQuantity, setPurchaseQuantity] = useState(1);
  const trackedProductId = useRef<number | null>(null);
  const pendingCartActionHandled = useRef(false);

  const loadProduct = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      setProduct(null);
      const data = /^\d+$/.test(slug)
        ? await productService.getProduct(Number(slug))
        : await productService.getProductBySlug(slug);
      setProduct(data);
      if (slug !== getProductSlug(data)) {
        const query = searchParams.toString();
        router.replace(`/products/${getProductSlug(data)}${query ? `?${query}` : ''}`);
      }
      if (trackedProductId.current !== data.id) {
        trackedProductId.current = data.id;
        recordViewEvent('product', data.id);
      }
    } catch (error) {
      console.error('Error loading product:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [router, searchParams, slug]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  useEffect(() => {
    const quantity = Number(searchParams.get('quantity'));
    if (
      authLoading
      || !isAuthenticated
      || !product
      || searchParams.get('addToCart') !== '1'
      || pendingCartActionHandled.current
    ) {
      return;
    }

    pendingCartActionHandled.current = true;
    const validQuantity = Number.isInteger(quantity) && quantity > 0 ? quantity : 1;
    router.replace(`/products/${getProductSlug(product)}`);
    setIsAddingToCart(true);

    void addProductToCart(product.id, validQuantity, product.image)
      .then(() => alert('Đã thêm sản phẩm vào giỏ hàng!'))
      .catch((error) => {
        console.error('Error resuming cart action:', error);
        alert('Không thể thêm sản phẩm vào giỏ hàng');
      })
      .finally(() => setIsAddingToCart(false));
  }, [addProductToCart, authLoading, isAuthenticated, product, router, searchParams]);

  const addToCart = async () => {
    if (!product || isAddingToCart) return;
    if (!isAuthenticated) {
      router.push(getCartLoginUrl(product, purchaseQuantity));
      return;
    }
    setIsAddingToCart(true);
    try {
      await addProductToCart(product.id, purchaseQuantity, product.image);
      alert('Đã thêm sản phẩm vào giỏ hàng!');
    } catch (error) {
      console.error('Error adding to cart:', error);
      alert('Không thể thêm sản phẩm vào giỏ hàng');
    } finally {
      setIsAddingToCart(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen">
        <Header />
        <div className="container mx-auto px-4 py-8">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
            <p className="mt-4 text-muted-foreground">Đang tải sản phẩm...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen">
        <Header />
        <div className="container mx-auto px-4 py-8">
          <div className="text-center">
            <p className="text-muted-foreground">
              {loadError ? 'Không thể tải sản phẩm lúc này. Vui lòng thử lại.' : 'Không tìm thấy sản phẩm'}
            </p>
            {loadError && (
              <Button onClick={loadProduct} className="mt-4">
                Thử lại
              </Button>
            )}
            <Button onClick={() => router.push('/products')} className="mt-4">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Quay lại sản phẩm
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <Button
          variant="ghost"
          onClick={() => router.push('/products')}
          className="mb-6"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Quay lại sản phẩm
        </Button>

        <Card>
          <div className="grid gap-6 p-4 sm:p-6 md:grid-cols-2 md:gap-8">
            <div className="relative aspect-square max-h-[32rem] overflow-hidden rounded-lg bg-white">
              {product.image ? (
                <Image
                  src={product.image}
                  alt={product.name}
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 512px"
                  className="object-contain p-4 sm:p-8"
                />
              ) : (
                <div className="flex items-center justify-center h-full text-muted-foreground">
                  Chưa có hình ảnh
                </div>
              )}
            </div>
            <div className="min-w-0 py-1 md:py-2">
              <CardHeader className="p-0 mb-4">
                <div className="flex items-start justify-between">
                  <CardTitle className="break-words text-2xl leading-tight sm:text-3xl">{product.name}</CardTitle>
                  {product.badge && (
                    <Badge className="ml-2">{product.badge}</Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-0 space-y-4">
                <div className="flex flex-wrap items-baseline gap-2 sm:gap-3">
                  <span className="text-3xl font-bold text-primary sm:text-4xl">
                    {formatVnd(product.price)}
                  </span>
                  {product.oldPrice && (
                    <span className="text-xl text-muted-foreground line-through">
                      {formatVnd(product.oldPrice)}
                    </span>
                  )}
                </div>

                {product.category && (
                  <Badge variant="secondary">{product.category}</Badge>
                )}

                <div>
                  <h3 className="font-semibold mb-2">Mô tả sản phẩm</h3>
                  <p className="text-muted-foreground">{product.description}</p>
                </div>

                {product.sku && (
                  <div>
                    <span className="text-sm text-muted-foreground">Mã sản phẩm: {product.sku}</span>
                  </div>
                )}

                {product.unit && (
                  <div>
                    <span className="text-sm text-muted-foreground">Đơn vị: {product.unit}</span>
                  </div>
                )}

                {product.moq && (
                  <div>
                    <span className="text-sm text-muted-foreground">Số lượng đặt tối thiểu (MOQ): {product.moq}</span>
                  </div>
                )}

                <div>
                  <span className={`text-sm font-semibold ${product.timeAvailable === 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                    {product.timeAvailable === 0 ? 'Giao ngay' : `Giao trong ${product.timeAvailable} ngày`}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold">Số lượng</span>
                  <div className="inline-flex h-11 items-center rounded-xl border border-border bg-white">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Giảm số lượng mua"
                      disabled={purchaseQuantity <= 1}
                      onClick={() => setPurchaseQuantity((quantity) => Math.max(1, quantity - 1))}
                      className="h-10 w-10 rounded-r-none"
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="w-10 text-center text-sm font-bold tabular-nums" aria-live="polite">
                      {purchaseQuantity}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Tăng số lượng mua"
                      onClick={() => setPurchaseQuantity((quantity) => quantity + 1)}
                      className="h-10 w-10 rounded-l-none"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <Button
                  size="lg"
                  className="w-full"
                  onClick={addToCart}
                  disabled={isAddingToCart}
                  aria-busy={isAddingToCart}
                >
                  {isAddingToCart ? <Loader2 className="h-5 w-5 mr-2 animate-spin" /> : <ShoppingCart className="h-5 w-5 mr-2" />}
                  {isAddingToCart ? 'Đang thêm...' : 'Thêm vào giỏ hàng'}
                </Button>
              </CardContent>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
