'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Header from '@/components/Header';
import { Button } from '@/components/ui/button';
import { ArrowRight, LayoutGrid, PackageSearch, Search, ShoppingCart, Wrench } from 'lucide-react';
import { Product, ProductCategory } from '@/types';
import { productService } from '@/services/product.service';
import { featureSettingsService, FeatureSetting } from '@/services/feature-settings.service';
import ProductCard from '@/components/ProductCard';
import PromotionSections from '@/components/PromotionSections';
import { getCategoryDisplayName } from '@/lib/category-labels';
import { getCartLoginUrl } from '@/lib/auth-redirect';

const serviceFeatures = [
  {
    icon: PackageSearch,
    title: 'Thông tin sản phẩm rõ ràng',
    description: 'Tên, mã, mô tả và giá bán'
  },
  {
    icon: LayoutGrid,
    title: 'Danh mục dễ khám phá',
    description: 'Lọc nhanh theo nhóm sản phẩm'
  },
  {
    icon: ShoppingCart,
    title: 'Giỏ hàng tiện lợi',
    description: 'Thêm, điều chỉnh và đặt hàng'
  },
];

function filterSellableProducts(products: Product[]) {
  return products.filter((product) => {
    if (product.timeAvailable > 0) return true;
    return typeof product.quantityAvailable !== 'number' || product.quantityAvailable > 0;
  });
}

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
  const [productsLoading, setProductsLoading] = useState(true);
  const [heroSearchQuery, setHeroSearchQuery] = useState('');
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
      router.push(getCartLoginUrl(product, 1));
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
      setProductsLoading(true);
      const data = await productService.getProducts(undefined, 10);
      setProducts(filterSellableProducts(data));
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setProductsLoading(false);
    }
  };

  const loadFeaturedProductImages = async () => {
    try {
      setFeaturedImagesLoadError(false);
      setFeaturedImages(filterSellableProducts(await productService.getFeaturedProductImages()));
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
        setProductCategories(data.map((category) => ({
          ...category,
          products: filterSellableProducts(category.products),
        })).filter((category) => category.products.length > 0));
        return;
      }
      const fallbackProducts = await productService.getProducts();
      setProductCategories(groupProductsByCategory(filterSellableProducts(fallbackProducts)));
    } catch (error) {
      console.error('Error loading products grouped by category:', error);
      try {
        const fallbackProducts = await productService.getProducts();
        setProductCategories(groupProductsByCategory(filterSellableProducts(fallbackProducts)));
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
          <div className="relative mx-auto grid max-w-6xl overflow-hidden rounded-2xl border border-violet-950/10 bg-[linear-gradient(115deg,#21103f_0%,#4c1d95_58%,#6d28d9_100%)] shadow-lg md:grid-cols-[1fr_0.9fr]">
            <div className="relative z-10 px-5 py-6 sm:px-9 sm:py-10 lg:py-12">
              <p className="mb-3 inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-violet-100">Thiết bị & dụng cụ gia đình</p>
              <h1 className="max-w-lg text-[1.75rem] font-bold leading-[1.1] tracking-tight text-white min-[380px]:text-3xl sm:text-4xl lg:text-[2.75rem]">Cần sửa chữa? Bắt đầu từ món đồ bạn cần.</h1>
              <p className="mt-4 max-w-md text-sm leading-6 text-violet-100/85">Tìm thiết bị điện nước, dụng cụ cầm tay và vật dụng gia đình theo tên hoặc danh mục.</p>
              <div className="mt-6 flex flex-col gap-2 min-[420px]:flex-row min-[420px]:flex-wrap">
                <Button className="w-full bg-white text-violet-900 hover:bg-violet-50 min-[420px]:w-auto" onClick={() => router.push('/products')}>Khám phá sản phẩm <ArrowRight className="ml-2 h-4 w-4" /></Button>
                <Button variant="outline" className="w-full border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white min-[420px]:w-auto" onClick={() => document.getElementById('home-categories')?.scrollIntoView({ behavior: 'smooth' })}>Chọn danh mục</Button>
              </div>
              <p className="mt-4 flex items-center gap-2 text-xs text-violet-100/80"><span className="h-2 w-2 rounded-full bg-emerald-400" />Dữ liệu sản phẩm trực tiếp từ cửa hàng</p>
            </div>
            <div className="relative flex min-h-[190px] flex-col sm:min-h-[270px] md:min-h-[330px]">
              <div className="relative min-h-[170px] flex-1 overflow-hidden bg-[radial-gradient(ellipse_at_70%_60%,#c4b5fd_0%,#8b5cf6_32%,transparent_72%)] sm:min-h-[250px]">
                {heroProducts.length > 0 ? (
                  <div className="absolute inset-0 flex items-center justify-center px-4 py-4 sm:px-6 sm:py-6">
                    <div className="relative grid h-full min-h-[150px] w-full max-w-xl grid-cols-3 items-center gap-2 sm:min-h-[220px] sm:gap-3">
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
                              sizes="(max-width: 768px) 33vw, 25vw"
                              quality={80}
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

        <section id="home-search" className="mx-auto max-w-6xl px-3 py-3 sm:px-6" aria-label="Tìm kiếm sản phẩm">
          <form
            className="relative mx-auto"
            onSubmit={(event) => {
              event.preventDefault();
              const query = heroSearchQuery.trim();
              router.push(query ? `/products?search=${encodeURIComponent(query)}` : '/products');
            }}
          >
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" />
            <input
              type="search"
              value={heroSearchQuery}
              onChange={(event) => setHeroSearchQuery(event.target.value)}
              placeholder="Tìm theo tên sản phẩm hoặc mã hàng..."
              aria-label="Tìm kiếm sản phẩm theo tên hoặc mã SKU"
              className="h-14 w-full rounded-2xl border border-violet-100 bg-white pl-12 pr-28 text-sm shadow-sm outline-none transition-shadow placeholder:text-slate-400 focus:border-primary/40 focus:ring-4 focus:ring-primary/10 sm:h-16 sm:pr-36 sm:text-base"
            />
            <Button type="submit" className="absolute right-2 top-1/2 h-10 -translate-y-1/2 rounded-xl px-3 sm:h-12 sm:px-5">
              Tìm kiếm
            </Button>
          </form>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-4 pt-5 sm:px-6" id="home-categories">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Bắt đầu khám phá</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight">Mua sắm theo danh mục</h2>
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
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {categoriesWithProducts.map((category) => (
                <button
                  type="button"
                  key={category.id}
                  onClick={() => router.push(`/products?category=${encodeURIComponent(category.name)}`)}
                  className="group flex min-w-0 items-center gap-3 rounded-2xl border border-border/70 bg-card p-3 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md sm:p-4"
                >
                  <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-primary/5 text-primary sm:h-16 sm:w-16">
                    {category.products[0]?.image ? (
                      <Image
                        src={category.products[0].image}
                        alt=""
                        fill
                        sizes="64px"
                        className="object-contain p-1"
                      />
                    ) : (
                      <LayoutGrid className="h-5 w-5" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold leading-5 text-slate-900">{getCategoryDisplayName(category.name)}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{category.products.length} sản phẩm</span>
                    <span className="mt-2 inline-flex items-center text-xs font-semibold text-primary">Khám phá <ArrowRight className="ml-1 h-3 w-3" /></span>
                  </span>
                </button>
              ))}
            </div>
          )}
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

        <section className="mx-auto max-w-6xl px-4 pb-10 pt-3 sm:px-6" id="featured-products">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Gợi ý mua sắm</p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight">Sản phẩm nổi bật</h2>
            </div>
            <Button variant="link" className="h-auto p-0 text-xs text-muted-foreground" onClick={() => router.push('/products')}>Xem tất cả <ArrowRight className="ml-2 h-3 w-3" /></Button>
          </div>
          {productsLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-5">
              {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="overflow-hidden rounded-xl border bg-card">
                  <div className="aspect-[5/4] animate-pulse bg-muted" />
                  <div className="space-y-2 p-3">
                    <div className="h-3 animate-pulse rounded bg-muted" />
                    <div className="h-8 animate-pulse rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Chưa có sản phẩm để hiển thị.</div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-5">
              {products.slice(0, 10).map((product) => (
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
          )}
        </section>
      </main>
    </div>
  );
}
