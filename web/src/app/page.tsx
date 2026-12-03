'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Header from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Truck, Shield, Headphones, ArrowRight, Wrench } from 'lucide-react';
import { Product, ProductCategory } from '@/types';
import { productService } from '@/services/product.service';
import { featureSettingsService, FeatureSetting } from '@/services/feature-settings.service';
import ProductCard from '@/components/ProductCard';
import PromotionSections from '@/components/PromotionSections';
import { getCategoryDisplayName } from '@/lib/category-labels';

const serviceFeatures = [
  {
    icon: Truck,
    title: 'Miễn phí vận chuyển',
    description: 'Đơn hàng từ 500K'
  },
  {
    icon: Shield,
    title: 'Thanh toán an toàn',
    description: 'Bảo mật 100%'
  },
  {
    icon: Headphones,
    title: 'Hỗ trợ 24/7',
    description: 'Luôn sẵn sàng'
  },
];

function groupProductsByCategory(products: Product[]): ProductCategory[] {
  const groups = new Map<string, Product[]>();

  products.forEach((product) => {
    const category = product.category?.trim() || 'Sản phẩm';
    groups.set(category, [...(groups.get(category) || []), product]);
  });

  return Array.from(groups, ([name, categoryProducts], index) => ({
    id: -(index + 1),
    name,
    slug: name.toLowerCase().replace(/\s+/g, '-'),
    isActive: 1,
    icon: '',
    products: categoryProducts,
  }));
}

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const { addToCart, cartQuantities, setCartQuantity } = useCart();
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [featuredImages, setFeaturedImages] = useState<Product[]>([]);
  const [productCategories, setProductCategories] = useState<ProductCategory[]>([]);
  const [flashSale, setFlashSale] = useState<FeatureSetting | null>(null);
  const [promotion, setPromotion] = useState<FeatureSetting | null>(null);
  const [featuredImagesLoadError, setFeaturedImagesLoadError] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesLoadError, setCategoriesLoadError] = useState(false);

  useEffect(() => {
    loadProducts();
    loadFeaturedProductImages();
    loadProductCategories();
    loadPromotions();
  }, []);

  const handleAddToCart = async (product: Product) => {
    if (!isAuthenticated) {
      router.push('/login?redirect=/products');
      return false;
    }
    try {
      await addToCart(product.id, 1, product.image);
      return true;
    } catch (error) {
      console.error('Error adding to cart:', error);
      alert('Không thể thêm sản phẩm vào giỏ hàng');
      return false;
    }
  };

  const handleDecreaseCartQuantity = async (product: Product, quantity: number) => {
    if (!isAuthenticated) {
      router.push('/login?redirect=/products');
      return false;
    }
    try {
      await setCartQuantity(product.id, quantity, product.image);
      return true;
    } catch (error) {
      console.error('Error updating cart quantity:', error);
      alert('Không thể cập nhật số lượng sản phẩm trong giỏ hàng');
      return false;
    }
  };

  const loadProducts = async () => {
    try {
      const data = await productService.getProducts();
      setProducts(data);
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const loadFeaturedProductImages = async () => {
    try {
      setFeaturedImagesLoadError(false);
      setFeaturedImages(await productService.getFeaturedProductImages());
    } catch (error) {
      console.error('Error loading featured product images:', error);
      setFeaturedImagesLoadError(true);
    }
  };

  const loadProductCategories = async () => {
    try {
      setCategoriesLoading(true);
      setCategoriesLoadError(false);
      const data = await productService.getProductsGroupedByCategory();
      if (data.length > 0) {
        setProductCategories(data);
        return;
      }
      const fallbackProducts = await productService.getProducts();
      setProductCategories(groupProductsByCategory(fallbackProducts));
    } catch (error) {
      console.error('Error loading products grouped by category:', error);
      try {
        const fallbackProducts = await productService.getProducts();
        setProductCategories(groupProductsByCategory(fallbackProducts));
        setCategoriesLoadError(false);
      } catch (fallbackError) {
        console.error('Error loading fallback products:', fallbackError);
        setCategoriesLoadError(true);
      }
    } finally {
      setCategoriesLoading(false);
    }
  };

  const loadPromotions = async () => {
    const [flashSaleSetting, promotionSetting] = await Promise.all([
      featureSettingsService.getSetting('flash_sale'),
      featureSettingsService.getSetting('promotion'),
    ]);
    setFlashSale(flashSaleSetting);
    setPromotion(promotionSetting);
  };

  const categoriesWithProducts = productCategories.filter((category) => category.products.length > 0);
  const heroProducts = featuredImages.slice(0, 3);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main>
        <section className="bg-[linear-gradient(180deg,hsl(var(--muted)/.45),hsl(var(--background)))] px-3 pb-3 pt-3 sm:px-6 sm:pt-5" aria-label="Giới thiệu cửa hàng">
          <div className="relative mx-auto grid max-w-6xl overflow-hidden rounded-2xl border border-primary/10 bg-[linear-gradient(110deg,#f6f3ff_0%,#fff_52%,#f1edff_100%)] shadow-sm md:grid-cols-[1fr_0.9fr]">
            <div className="relative z-10 px-5 py-7 sm:px-9 sm:py-10 lg:py-12">
              <p className="mb-3 inline-flex rounded-full bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-primary">Dụng cụ & thiết bị công nghiệp</p>
              <h1 className="max-w-lg text-[1.75rem] font-bold leading-[1.1] tracking-tight text-slate-950 min-[380px]:text-3xl sm:text-4xl lg:text-[2.75rem]">Thiết bị tốt cho mọi <span className="text-primary">công trình</span></h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-slate-600">Dụng cụ, thiết bị điện và vật tư công nghiệp đáng tin cậy, giá minh bạch, giao nhanh cho mọi nhu cầu.</p>
              <div className="mt-6 flex flex-col gap-2 min-[420px]:flex-row min-[420px]:flex-wrap">
                <Button className="w-full min-[420px]:w-auto" onClick={() => router.push('/products')}>Khám phá sản phẩm <ArrowRight className="ml-2 h-4 w-4" /></Button>
                <Button variant="outline" className="w-full border-slate-300 bg-white/70 text-slate-800 min-[420px]:w-auto" onClick={() => document.getElementById('featured-products')?.scrollIntoView({ behavior: 'smooth' })}>Xem sản phẩm nổi bật</Button>
              </div>
              <p className="mt-4 flex items-center gap-2 text-xs text-slate-500"><span className="h-2 w-2 rounded-full bg-emerald-500" />Sản phẩm được cập nhật trực tiếp từ cửa hàng</p>
            </div>
            <div className="relative flex min-h-[190px] flex-col sm:min-h-[270px] md:min-h-[330px]">
              <div className="relative min-h-[190px] flex-1 overflow-hidden bg-[radial-gradient(ellipse_at_70%_60%,#c4b5fd_0%,#ede9fe_40%,transparent_72%)] sm:min-h-[250px]">
                {heroProducts.length > 0 ? (
                  <div className="absolute inset-0 flex items-center justify-center px-4 py-4 sm:px-6 sm:py-6">
                    <div className="relative grid h-full min-h-[175px] w-full max-w-xl grid-cols-3 items-center gap-2 sm:gap-3">
                      {heroProducts.map((product, index) => (
                        product.image ? (
                          <div
                            key={product.id}
                            className="relative aspect-square w-full overflow-hidden rounded-xl bg-white/90 p-2 shadow-lg sm:p-3"
                          >
                            <Image
                              src={product.image}
                              alt={product.name}
                              fill
                              sizes="(max-width: 768px) 40vw, 25vw"
                              className="object-contain"
                              priority={index === 0}
                            />
                          </div>
                        ) : null
                      ))}
                    </div>
                  </div>
                ) : featuredImagesLoadError ? (
                  <div className="absolute inset-0 flex items-center justify-center px-5 text-center text-sm text-muted-foreground">
                    Không thể tải ảnh sản phẩm nổi bật.
                  </div>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-primary/50">
                    <Wrench className="h-24 w-24" strokeWidth={1} />
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

       <section className="mx-auto max-w-6xl px-3 py-3 sm:px-6" aria-label="Dịch vụ cửa hàng">
          <div className="grid grid-cols-1 gap-2 rounded-xl border border-border/70 bg-card px-4 py-3 shadow-sm sm:grid-cols-3 sm:gap-0 sm:px-2">
            {serviceFeatures.map((feature, index) => {
              const Icon = feature.icon;

              return (
                <div
                  key={feature.title}
                  className={`
                    flex items-center gap-3 px-3 py-2 sm:justify-center sm:py-3
                    ${index < serviceFeatures.length - 1 ? 'sm:border-r sm:border-border/70' : ''}
                  `}
                >
                  <div className="shrink-0 rounded-xl bg-primary/10 p-2.5 text-primary">
                    <Icon className="h-4 w-4" />
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold">
                      {feature.title}
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {feature.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <PromotionSections
          products={products}
          flashSale={flashSale}
          promotion={promotion}
          onAddToCart={handleAddToCart}
          cartQuantities={cartQuantities}
          onDecreaseCartQuantity={handleDecreaseCartQuantity}
        />

        <section className="mx-auto max-w-6xl px-4 pb-8 pt-5 sm:px-6" id="featured-products">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Khám phá cửa hàng</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight">Sản phẩm nổi bật theo danh mục</h2>
            </div>
            <Button variant="link" className="h-auto p-0 text-xs text-muted-foreground" onClick={() => router.push('/products')}>Tất cả sản phẩm <ArrowRight className="ml-2 h-3 w-3" /></Button>
          </div>
          {categoriesLoading ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Đang tải danh mục sản phẩm...</p>
          ) : categoriesLoadError ? (
            <div className="rounded-2xl border border-dashed p-10 text-center">
              <p className="font-semibold">Không thể tải danh mục sản phẩm lúc này</p>
              <p className="mt-1 text-sm text-muted-foreground">Vui lòng thử lại sau ít phút.</p>
              <Button variant="outline" className="mt-4" onClick={loadProductCategories}>Thử lại</Button>
            </div>
          ) : categoriesWithProducts.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Chưa có danh mục sản phẩm để hiển thị.</div>
          ) : (
            <div className="space-y-8">
              {categoriesWithProducts.map((category) => (
                <section key={category.id} aria-label={`Sản phẩm ${getCategoryDisplayName(category.name)}`}>
                  <div className="mb-3 flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-semibold">{getCategoryDisplayName(category.name)}</h3>
                    <Button
                      variant="link"
                      className="h-auto shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/15 hover:no-underline"
                      onClick={() => router.push(`/products?category=${encodeURIComponent(category.name)}`)}
                    >
                      Xem danh mục <ArrowRight className="ml-1 h-3 w-3" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {category.products.slice(0, 5).map((product) => (
                      <ProductCard
                        key={product.id}
                        product={product}
                        onAddToCart={handleAddToCart}
                        onDecreaseCartQuantity={handleDecreaseCartQuantity}
                        cartQuantity={cartQuantities[product.id] ?? 0}
                        compact
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
