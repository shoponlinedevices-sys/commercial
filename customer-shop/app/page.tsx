"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ChatWidget from "@/components/chat/ChatWidget";
import { recordViewEvent } from "@/lib/presence";

const GATEWAY_URL = (process.env.NEXT_PUBLIC_GATEWAY_URL || "http://localhost:4000").replace(/\/+$/, "");

type Product = {
  id: number;
  name: string;
  price: number;
  image?: string;
  description?: string;
  category?: string;
  timeAvailable?: number;
  time_available?: number;
};

type CartLine = Product & { quantity: number };

async function gateway<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${GATEWAY_URL}${path}`, options);
  if (!response.ok) throw new Error(await response.text() || `Lỗi API (${response.status})`);
  return response.json();
}

type UserProfile = {
  id?: number;
  username?: string;
  email?: string;
  full_name?: string;
  phone?: string;
};

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [view, setView] = useState<"shop" | "cart" | "checkout" | "login" | "profile">("shop");
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [message, setMessage] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileAddress, setProfileAddress] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [token, setToken] = useState("");
  const [userId, setUserId] = useState<number | null>(null);

  useEffect(() => {
    const savedView = localStorage.getItem("customer-shop-view");
    if (savedView === "shop" || savedView === "cart" || savedView === "checkout" || savedView === "login" || savedView === "profile") {
      setView(savedView);
    }
    const savedCart = localStorage.getItem("customer-shop-cart");
    if (savedCart) setCart(JSON.parse(savedCart));
    setToken(localStorage.getItem("customer-shop-token") || "");
    const savedUser = localStorage.getItem("customer-shop-user");
    if (savedUser) {
      const parsed = JSON.parse(savedUser);
      setUserId(parsed?.id ?? null);
      setUsername(parsed?.name || "");
    }
    const savedProfile = localStorage.getItem("customer-shop-profile");
    if (savedProfile) {
      const parsed = JSON.parse(savedProfile);
      setProfileName(parsed?.name || "");
      setProfileEmail(parsed?.email || "");
      setProfilePhone(parsed?.phone || "");
      setProfileAddress(parsed?.address || "");
    }
    gateway<{ products: Product[] }>("/products?limit=100")
      .then((data) => setProducts(data.products || []))
      .catch((error) => setMessage(error.message))
      .finally(() => setLoading(false));
  }, []);

  const loggedProducts = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (loading) return;
    for (const product of products) {
      if (loggedProducts.current.has(product.id)) continue;
      loggedProducts.current.add(product.id);
      recordViewEvent("product", product.id);
    }
  }, [loading, products]);

  const fetchProfile = async () => {
    if (!token || !userId) return;
    setProfileLoading(true);
    try {
      const data = await gateway<UserProfile>(`/user-profile/${userId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setProfileName(data.full_name || "");
      setProfileEmail(data.email || "");
      setProfilePhone(data.phone || "");
      await fetchDefaultAddress();
      localStorage.setItem(
        "customer-shop-profile",
        JSON.stringify({
          name: data.full_name || "",
          email: data.email || "",
          phone: data.phone || "",
          address: profileAddress || "",
        }),
      );
    } catch (error) {
      const savedProfile = localStorage.getItem("customer-shop-profile");
      if (savedProfile) {
        const parsed = JSON.parse(savedProfile);
        setProfileName(parsed?.name || "");
        setProfileEmail(parsed?.email || "");
        setProfilePhone(parsed?.phone || "");
        setProfileAddress(parsed?.address || "");
      }
      setMessage("Không tải được hồ sơ từ máy chủ. Đang sử dụng thông tin đã lưu cục bộ.");
    } finally {
      setProfileLoading(false);
    }
  };

  const fetchDefaultAddress = async () => {
    if (!token || !userId) return;
    try {
      const data = await gateway<any>(`/delivery-address/default/${userId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const street = data?.street_address || data?.address || "";
      const city = data?.province || data?.city || "";
      const district = data?.district || "";
      const ward = data?.ward || "";
      const fullAddress = [street, ward, district, city].filter(Boolean).join(", ");
      setProfileAddress(fullAddress || "");
    } catch {
      // address optional, ignore if unavailable
    }
  };

  useEffect(() => {
    localStorage.setItem("customer-shop-view", view);
  }, [view]);

  useEffect(() => {
    localStorage.setItem("customer-shop-cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (token && userId) {
      fetchProfile();
    }
  }, [token, userId]);

  useEffect(() => {
    if (view === "checkout" && token && userId) {
      fetchProfile();
    }
  }, [view, token, userId]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return products;
    return products.filter((product) =>
      `${product.name} ${product.category || ""}`.toLowerCase().includes(needle),
    );
  }, [products, query]);

  const total = cart.reduce((sum, line) => sum + Number(line.price) * line.quantity, 0);

  const addToCart = (product: Product) => {
    setCart((current) => {
      const found = current.find((line) => line.id === product.id);
      return found
        ? current.map((line) => line.id === product.id ? { ...line, quantity: line.quantity + 1 } : line)
        : [...current, { ...product, quantity: 1 }];
    });
    setMessage(`Đã thêm ${product.name}`);
  };

  const changeQuantity = (id: number, quantity: number) => {
    if (quantity < 1) setCart((current) => current.filter((line) => line.id !== id));
    else setCart((current) => current.map((line) => line.id === id ? { ...line, quantity } : line));
  };

  const login = async () => {
    const response = await gateway<{ access_token: string; user: { id: number; name?: string; username?: string } }>("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    setToken(response.access_token);
    setUserId(response.user.id);
    setUsername(response.user.name || response.user.username || username);
    localStorage.setItem("customer-shop-token", response.access_token);
    localStorage.setItem("customer-shop-user", JSON.stringify({ id: response.user.id, name: response.user.name || response.user.username || username }));
    fetchProfile();
    setView("shop");
    setMessage("");
  };

  const register = async () => {
    await gateway("/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password, phone: profilePhone }),
    });
  };

  const logout = () => {
    setToken("");
    setUserId(null);
    setUsername("");
    setPassword("");
    setProfileName("");
    setProfileEmail("");
    setProfilePhone("");
    setProfileAddress("");
    localStorage.removeItem("customer-shop-token");
    localStorage.removeItem("customer-shop-user");
    localStorage.removeItem("customer-shop-profile");
    setView("shop");
    setMessage("");
  };

  const saveProfile = async () => {
    setSavingProfile(true);
    setMessage("");
    try {
      localStorage.setItem("customer-shop-profile", JSON.stringify({ name: profileName, email: profileEmail, phone: profilePhone, address: profileAddress }));
      if (token && userId) {
        try {
          await gateway<UserProfile>(`/user-profile/${userId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token.trim()}` },
            body: JSON.stringify({ full_name: profileName, email: profileEmail, phone: profilePhone }),
          });
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          setMessage("Cập nhật tên/SĐT/email thất bại: " + errMsg);
          setSavingProfile(false);
          return;
        }
        try {
          const addresses = await gateway<any[]>(`/delivery-address/user/${userId}`, {
            headers: { Authorization: `Bearer ${token.trim()}` },
          });
          const defaultAddress = addresses.find((address) => address.is_default === 1) || addresses[0];
          const addressBody = {
            recipient_name: profileName,
            phone: profilePhone,
            street_address: profileAddress,
            province: "",
            district: "",
            ward: "",
            is_default: 1,
          };

          let addressId = defaultAddress?.id;
          if (addressId) {
            await gateway(`/delivery-address/${addressId}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token.trim()}` },
              body: JSON.stringify(addressBody),
            });
          } else {
            const created = await gateway<any>(`/delivery-address/user/${userId}`, {
              method: "POST",
              headers: { "Content-Type": "application/json", Authorization: `Bearer ${token.trim()}` },
              body: JSON.stringify(addressBody),
            });
            addressId = created?.id;
          }

          if (addressId) {
            await gateway(`/delivery-address/default/${userId}/${addressId}`, {
              method: "PUT",
              headers: { Authorization: `Bearer ${token.trim()}` },
            });
          }
        } catch (error) {
          const errMsg = error instanceof Error ? error.message : String(error);
          setMessage("Lưu địa chỉ thất bại: " + errMsg);
          setSavingProfile(false);
          return;
        }
        await fetchDefaultAddress();
      }
      setMessage("Đã cập nhật đầy đủ thông tin (tên, SĐT, email, địa chỉ).");
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      setMessage("Lưu thông tin thất bại: " + errMsg);
    } finally {
      setSavingProfile(false);
    }
  };

  const placeOrder = async () => {
    if (!token || !userId) throw new Error("Vui lòng đăng nhập trước khi đặt hàng.");
    if (!profileName || !profilePhone || !profileAddress) throw new Error("Vui lòng cập nhật họ tên, số điện thoại và địa chỉ trong hồ sơ trước khi đặt hàng.");
    await gateway("/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token.trim()}` },
      body: JSON.stringify({
        userId,
        totalAmount: total,
        orderLines: cart.map((line) => ({
          productId: line.id,
          unitPrice: Number(line.price),
          quantity: line.quantity,
        })),
        shippingAddress: profileAddress,
        customerName: profileName,
        customerPhone: profilePhone,
      }),
    });
  };

  const submitOrder = async () => {
    setOrdering(true);
    setMessage("");
    try {
      await placeOrder();
      setCart([]);
      setView("shop");
      setMessage("Đặt hàng thành công! Cửa hàng sẽ liên hệ xác nhận.");
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : "Không thể đặt hàng.";
      if (errMsg.includes("401") || errMsg.includes("Unauthorized")) {
        setToken("");
        setUserId(null);
        setUsername("");
        setPassword("");
        setProfileName("");
        setProfileEmail("");
        setProfilePhone("");
        setProfileAddress("");
        localStorage.removeItem("customer-shop-token");
        localStorage.removeItem("customer-shop-user");
        localStorage.removeItem("customer-shop-profile");
        setView("login");
        setMessage("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      } else {
        setMessage(errMsg);
      }
    } finally {
      setOrdering(false);
    }
  };

  const money = (value: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(value);

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 pb-24">
      <header className="sticky top-0 z-10 -mx-4 mb-5 flex items-center justify-between border-b bg-white/95 px-4 py-3 backdrop-blur">
        <button onClick={() => setView("shop")} className="flex items-center gap-2 text-xl font-black text-blue-800">
          <img src="/logo.png" alt="Logo" className="h-9 w-9 rounded-xl object-contain border border-slate-200 bg-white" />
          <span>Thế giới thiết bị</span>
        </button>
        <div className="flex items-center gap-2">
          {token ? (
            <div className="flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs text-blue-800">
              <button onClick={() => setView("profile")} className="flex items-center gap-2 font-medium hover:underline">
                <span>Xin chào, {profileName || username || "khách hàng"}</span>
              </button>
              <button onClick={logout} className="ml-2 font-bold underline hover:text-blue-700">Đăng xuất</button>
            </div>
          ) : (
            <button onClick={() => setView("login")} className="rounded-full border px-4 py-2 font-bold text-blue-700 hover:bg-blue-50 transition">
              Đăng nhập
            </button>
          )}
          <button onClick={() => setView("cart")} className="flex items-center gap-1.5 rounded-full bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-800 transition relative">
            <span>🛒</span>
            Giỏ hàng ({cart.reduce((sum, line) => sum + line.quantity, 0)})
            {cart.reduce((sum, line) => sum + line.quantity, 0) > 0 && (
              <span className="absolute -top-2 -right-2 h-5 w-5 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center">
                {cart.reduce((sum, line) => sum + line.quantity, 0)}
              </span>
            )}
          </button>
        </div>
      </header>

      {message && (
        <div className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900" role="status">
          {message}
          <button className="ml-3 font-bold" onClick={() => setMessage("")}>Đóng</button>
        </div>
      )}

      {view === "shop" && (
        <>
          <section className="mb-6 rounded-3xl bg-gradient-to-r from-blue-700 via-blue-800 to-indigo-900 px-6 py-10 text-white shadow-lg">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-3xl">🔍</span>
              <h1 className="text-3xl font-black">Tìm thiết bị bạn cần</h1>
            </div>
            <p className="mt-2 text-blue-100">Nhập tên sản phẩm hoặc chọn sản phẩm bên dưới.</p>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ví dụ: máy khoan..."
              className="mt-5 h-12 w-full rounded-2xl px-4 text-base text-slate-900 outline-none border-0 shadow-sm"
            />
          </section>
          {loading ? (
            <p>Đang tải sản phẩm...</p>
          ) : (
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filtered.map((product) => (
                <article key={product.id} className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm hover:shadow-md transition-all">
                  <div className="flex aspect-square items-center justify-center bg-slate-50 p-3 group-hover:bg-blue-50 transition-colors">
                    {product.image ? <img src={product.image} alt={product.name} className="h-full w-full object-contain group-hover:scale-105 transition-transform" /> : <span className="text-4xl">📦</span>}
                  </div>
                  <div className="p-3">
                    <h2 className="line-clamp-2 min-h-10 text-sm font-bold text-slate-900">{product.name}</h2>
                    <p className="mt-2 font-black text-blue-700">{money(Number(product.price))}</p>
                    <p className={`mt-2 text-xs font-semibold ${Number(product.timeAvailable ?? product.time_available ?? 0) === 0 ? "text-green-600" : "text-slate-500"}`}>
                      {Number(product.timeAvailable ?? product.time_available ?? 0) === 0
                        ? "Giao ngay"
                        : `Giao trong ${Number(product.timeAvailable ?? product.time_available)} ngày`}
                    </p>
                    {(() => {
                      const cartLine = cart.find((line) => line.id === product.id);
                      if (cartLine) {
                        return (
                          <div className="mt-3 flex flex-col sm:flex-row gap-1 sm:gap-2">
                            <button onClick={() => changeQuantity(cartLine.id, cartLine.quantity - 1)} className="h-9 w-9 rounded-xl border border-slate-200 font-bold text-blue-700 hover:bg-blue-50 transition">−</button>
                            <button disabled className="h-9 w-8 rounded-xl bg-blue-50 font-bold text-blue-700 text-center">{cartLine.quantity}</button>
                            <button onClick={() => changeQuantity(cartLine.id, cartLine.quantity + 1)} className="h-9 w-9 rounded-xl border border-slate-200 font-bold text-blue-700 hover:bg-blue-50 transition">+</button>
                            <button onClick={() => setCart((current) => current.filter((l) => l.id !== product.id))} className="h-9 px-3 rounded-xl border border-red-200 bg-red-50 font-bold text-red-700 hover:bg-red-100 transition">Xóa</button>
                          </div>
                        );
                      }
                      return (
                        <button onClick={() => addToCart(product)} className="mt-3 h-11 w-full rounded-xl bg-blue-700 font-bold text-white hover:bg-blue-800 transition">Thêm vào giỏ</button>
                      );
                    })()}
                  </div>
                </article>
              ))}
            </section>
          )}
          {!loading && filtered.length === 0 && <p>Không tìm thấy sản phẩm phù hợp.</p>}
        </>
      )}

      {view === "login" && (
        <section className="mx-auto max-w-md mt-10 rounded-3xl border border-blue-100 bg-white shadow-sm p-8">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-black text-slate-900">Đăng nhập</h1>
            <p className="mt-1 text-slate-600">Chào mừng bạn quay lại</p>
          </div>
          <div className="space-y-3">
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Tên đăng nhập" className="h-11 w-full rounded-xl border border-slate-200 px-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mật khẩu" className="h-11 w-full rounded-xl border border-slate-200 px-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
            <button onClick={() => login().catch((error) => setMessage(error.message))} className="h-11 w-full rounded-xl bg-blue-700 font-bold text-white hover:bg-blue-800 transition">Đăng nhập</button>
          </div>
          <details className="mt-6 pt-4 border-t border-slate-100">
            <summary className="cursor-pointer font-bold text-blue-700 flex items-center gap-1">Chưa có tài khoản? Tạo mới</summary>
            <div className="mt-3 space-y-3">
              <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Tên đăng nhập mới" className="h-11 w-full rounded-xl border border-slate-200 px-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mật khẩu mới" className="h-11 w-full rounded-xl border border-slate-200 px-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              <input value={profilePhone} onChange={(e) => setProfilePhone(e.target.value)} placeholder="Số điện thoại" className="h-11 w-full rounded-xl border border-slate-200 px-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" />
              <button onClick={() => register().then(() => setMessage("Tạo tài khoản thành công. Hãy đăng nhập.")).catch((error) => setMessage(error.message))} className="h-11 w-full rounded-xl border border-slate-200 font-bold text-blue-700 hover:bg-blue-50 transition">Tạo tài khoản</button>
            </div>
          </details>
          <button onClick={() => setView("shop")} className="mt-6 w-full rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-blue-700 hover:bg-blue-50 transition">Hủy, về trang chủ</button>
        </section>
      )}

      {view === "profile" && (
        <section className="mx-auto max-w-md mt-10 rounded-3xl border border-blue-100 bg-white shadow-sm p-8">
          <div className="flex items-center gap-4 mb-6">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-50">
              <span className="text-2xl">👤</span>
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900">{profileName || username || "Khách hàng"}</h1>
              <p className="text-sm text-slate-500">Tài khoản của bạn</p>
            </div>
          </div>

          <div className="space-y-3 text-sm mb-8">
            <div className="flex items-center gap-4 border-b border-slate-100 pb-3">
              <span className="w-24 text-slate-500 font-medium">Tên đăng nhập</span>
              <span className="font-medium text-slate-700">{username || "Chưa có"}</span>
            </div>
            <div className="flex items-center gap-4 border-b border-slate-100 pb-3">
              <span className="w-24 text-slate-500 font-medium">Họ và tên</span>
              <span className="font-medium text-slate-700">{profileName || "Chưa có"}</span>
            </div>
            <div className="flex items-center gap-4 border-b border-slate-100 pb-3">
              <span className="w-24 text-slate-500 font-medium">Email</span>
              <span className="font-medium text-slate-700">{profileEmail || "Chưa có"}</span>
            </div>
            <div className="flex items-center gap-4 border-b border-slate-100 pb-3">
              <span className="w-24 text-slate-500 font-medium">Số điện thoại</span>
              <span className="font-medium text-slate-700">{profilePhone || "Chưa có"}</span>
            </div>
            <div className="flex items-center gap-4 pb-3">
              <span className="w-24 text-slate-500 font-medium">Địa chỉ giao hàng</span>
              <span className="font-medium text-slate-700">{profileAddress || "Chưa có"}</span>
            </div>
          </div>

          {profileLoading ? (
            <p className="text-sm text-slate-500 text-center">Đang tải thông tin...</p>
          ) : (
            <>
              <h2 className="mb-4 font-bold text-lg text-slate-800">Cập nhật thông tin</h2>
              <form onSubmit={(e) => {
    e.preventDefault();
    saveProfile();
  }} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Họ và tên</label>
                <input
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  placeholder="Nhập họ và tên"
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
                <input
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  type="email"
                  placeholder="Nhập email"
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Số điện thoại</label>
                <input
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="Nhập số điện thoại"
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Địa chỉ giao hàng</label>
                <textarea
                  value={profileAddress}
                  onChange={(e) => setProfileAddress(e.target.value)}
                  placeholder="Nhập địa chỉ giao hàng"
                  className="min-h-[80px] w-full rounded-xl border border-slate-200 px-3 py-2.5 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                />
              </div>
              <button type="submit" disabled={savingProfile} className="h-11 w-full rounded-xl bg-blue-700 font-bold text-white hover:bg-blue-800 transition disabled:opacity-60 disabled:cursor-not-allowed">
                {savingProfile ? "Đang lưu..." : "Lưu thông tin"}
              </button>
            </form>
            </>
          )}
          <button onClick={() => setView("shop")} className="mt-8 w-full rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-blue-700 hover:bg-blue-50 transition">Về trang chủ</button>
        </section>
      )}

      {view === "cart" && (
        <section className="mx-auto max-w-5xl mt-10 rounded-3xl border border-blue-100 bg-white shadow-sm p-6">
          <div className="flex items-center gap-2 mb-6">
            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-2">
              <span>🛒</span>
              Giỏ hàng
            </h1>
            <button onClick={() => setView("shop")} className="ml-auto rounded-xl border border-slate-200 px-4 py-2 font-bold text-blue-700 hover:bg-blue-50 transition">Quay lại sản phẩm</button>
          </div>
          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-lg">Giỏ hàng đang trống.</p>
              <button onClick={() => setView("shop")} className="mt-4 rounded-xl bg-blue-700 px-5 py-3 font-bold text-white hover:bg-blue-800 transition">Tiếp tục mua</button>
            </div>
          ) : (
            <>
              <div className="mt-4 space-y-3">
                {cart.map((line) => (
                  <div key={line.id} className="flex flex-col sm:flex-row items-start sm:items-center gap-3 rounded-2xl border bg-white p-3">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                      {line.image ? <img src={line.image} alt="" className="h-full w-full object-contain" /> : "📦"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900">{line.name}</p>
                      <p className="text-blue-700">{money(Number(line.price))}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button aria-label="Giảm" onClick={() => changeQuantity(line.id, line.quantity - 1)} className="h-10 w-10 rounded-lg border font-bold">−</button>
                      <b className="w-6 text-center">{line.quantity}</b>
                      <button aria-label="Tăng" onClick={() => changeQuantity(line.id, line.quantity + 1)} className="h-10 w-10 rounded-lg border font-bold">+</button>
                      <button aria-label="Xóa" onClick={() => setCart((current) => current.filter((l) => l.id !== line.id))} className="h-10 w-10 rounded-lg border text-red-600 hover:bg-red-50 font-bold">Xóa</button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between rounded-2xl bg-slate-100 p-4">
                <b>Tổng cộng</b><b className="text-xl text-blue-700">{money(total)}</b>
              </div>
              {cart.length > 0 && (
                <button onClick={() => setCart([])} className="mt-3 w-full h-11 rounded-xl border border-red-200 bg-red-50 px-4 py-2 font-bold text-red-700 hover:bg-red-100 transition">
                  Xóa toàn bộ giỏ hàng
                </button>
              )}
              <div className="mt-4 flex flex-col sm:flex-row gap-3">
                <button onClick={() => setView("shop")} className="flex-1 h-14 rounded-xl border border-slate-200 bg-white px-4 py-2 font-bold text-blue-700 hover:bg-blue-50 transition">Tiếp tục mua</button>
                <button onClick={() => setView("checkout")} className="flex-1 h-14 rounded-2xl bg-blue-700 font-bold text-lg text-white hover:bg-blue-800 transition">Tiếp tục đặt hàng</button>
              </div>
            </>
          )}
        </section>
      )}

      {view === "checkout" && (
        <section className="mx-auto max-w-5xl mt-10 rounded-3xl border border-blue-100 bg-white shadow-sm p-8">
          <h1 className="text-2xl font-black text-slate-900 mb-2">Thông tin nhận hàng</h1>
          <p className="mt-1 text-slate-600">Chỉ cần xác nhận vài thông tin để cửa hàng giao đơn.</p>
          {!token ? (
            <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50 p-6 text-center">
              <p className="mb-4 text-slate-700">Vui lòng đăng nhập để tiếp tục đặt hàng.</p>
              <button onClick={() => setView("login")} className="h-11 w-full rounded-xl bg-blue-700 font-bold text-white hover:bg-blue-800 transition mb-3">Đăng nhập</button>
              <button onClick={() => setView("shop")} className="h-11 w-full rounded-xl border border-slate-200 font-bold text-blue-700 hover:bg-blue-50 transition">Quay lại trang chủ</button>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Tổng thanh toán</p>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black text-blue-700">{money(total)}</span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-white p-4">
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Thông tin giao hàng</p>
                  <div className="space-y-2">
                    <div className="flex items-start gap-2">
                      <span className="text-xs font-bold text-blue-700">Họ tên:</span>
                      <span className="text-sm text-slate-600">{profileName || username || "Chưa có"}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="text-xs font-bold text-blue-700">Số điện thoại:</span>
                      <span className="text-sm text-slate-600">{profilePhone || "Chưa có"}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="text-xs font-bold text-blue-700">Địa chỉ:</span>
                      <span className="text-sm text-slate-600">{profileAddress || "Chưa có"}</span>
                    </div>
                  </div>
                  <button onClick={() => setView("profile")} className="mt-3 text-xs font-bold underline text-blue-700 hover:text-blue-900">Cập nhật thông tin</button>
                </div>
              </div>
              <div className="mt-4 flex flex-col sm:flex-row gap-3">
                {!profileName || !profilePhone || !profileAddress && (
                  <div className="rounded-xl border border-red-100 bg-red-50 p-3 mb-3">
                    <p className="text-sm text-red-800 flex items-center gap-2">
                      <span>⚠️</span>
                      Vui lòng cập nhật đầy đủ họ tên, số điện thoại và địa chỉ trong hồ sơ trước khi đặt hàng.
                    </p>
                  </div>
                )}
                <button disabled={ordering || !profileName || !profilePhone || !profileAddress} onClick={submitOrder} className="flex-1 h-12 rounded-xl bg-blue-700 font-bold text-lg text-white hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition">
                  {ordering ? "Đang gửi đơn..." : "Đặt hàng"}
                </button>
                <button onClick={() => setView("cart")} className="flex-1 h-12 rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-blue-700 hover:bg-blue-50 transition">Xem lại thông tin chi tiết giỏ hàng</button>
              </div>
            </div>
          )}
        </section>
      )}
      <ChatWidget />
    </main>
  );
}
