'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Toast, ToastDescription, ToastTitle } from '@/components/ui/toast';
import { useSearchParams } from 'next/navigation';
import { getSafeAuthRedirect } from '@/lib/auth-redirect';

export default function LoginPage() {
  const { login, register } = useAuth();
  const searchParams = useSearchParams();
  const redirectTo = getSafeAuthRedirect(searchParams.get('redirect'));
  const isCartIntent = searchParams.get('intent') === 'cart';
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await login(username, password, redirectTo);
      } else {
        await register(username, password, phone, redirectTo);
      }
    } catch (err: any) {
      setError(err.message || 'Xác thực không thành công');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold text-center">
            {isCartIntent
              ? isLogin ? 'Đăng nhập để đặt hàng' : 'Tạo tài khoản để đặt hàng'
              : isLogin ? 'Chào mừng bạn trở lại' : 'Tạo tài khoản'}
          </CardTitle>
          <CardDescription className="text-center">
            {isCartIntent
              ? 'Đăng nhập hoặc tạo tài khoản để tiếp tục đặt hàng'
              : isLogin
              ? 'Đăng nhập để tiếp tục'
              : 'Đăng ký để bắt đầu mua sắm'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isCartIntent && (
            <div className="mb-5 rounded-xl border border-primary/20 bg-primary/5 p-3 text-center text-sm text-primary">
              Bạn cần có tài khoản để đặt hàng. Sau khi xác thực, sản phẩm sẽ được thêm vào giỏ hàng.
            </div>
          )}
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl bg-muted p-1" aria-label="Chọn hình thức xác thực">
            <button
              type="button"
              onClick={() => {
                setIsLogin(true);
                setError('');
              }}
              aria-pressed={isLogin}
              className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${isLogin ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              disabled={loading}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setIsLogin(false);
                setError('');
              }}
              aria-pressed={!isLogin}
              className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${!isLogin ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              disabled={loading}
            >
              Tạo tài khoản
            </button>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="username">Tên đăng nhập</Label>
              <Input
                id="username"
                type="text"
                placeholder="Nhập tên đăng nhập"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Mật khẩu</Label>
              <Input
                id="password"
                type="password"
                placeholder="Nhập mật khẩu"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="phone">Số điện thoại *</Label>
                <Input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="Nhập số điện thoại để liên hệ"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>
            )}
            {error && (
              <Toast>
                <ToastTitle>Lỗi</ToastTitle>
                <ToastDescription>{error}</ToastDescription>
              </Toast>
            )}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Đang xử lý...' : isLogin ? 'Đăng nhập' : 'Đăng ký'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
