# Customer Shop

Project Next.js độc lập dành cho khách mua hàng, giao diện đơn giản và ưu tiên mobile.

Project chỉ gọi API qua gateway hiện có; không sửa hoặc thêm API microservices/gateway.

## Chạy local

```powershell
cd C:\Commercial\customer-shop
Copy-Item .env.example .env.local
npm run dev
```

Mở http://localhost:3011.

Luồng chính:
1. Tìm và xem sản phẩm từ `GET /products`.
2. Thêm sản phẩm vào giỏ lưu trên trình duyệt.
3. Đăng nhập hoặc đăng ký qua `/auth/login` và `/auth/register`.
4. Gửi đơn qua `POST /orders` kèm bearer token.

## Triển khai trên shop.thegioithietbi.online

Phần dưới chạy trên server Linux (nginx/systemd/certbot). Nếu build trên Windows, dùng tương đương PowerShell cho lệnh `npm`/`docker`.

### Yêu cầu

- DNS: thêm `A` record `shop.thegioithietbi.online` trỏ tới IP server (hoặc `CNAME` nếu có CDN).
- TLS: có chứng chỉ cho `shop.thegioithietbi.online`. Chứng chỉ hiện có của web chỉ gồm `thegioithietbi.online` và `www.thegioithietbi.online`, chưa có subdomain này.
- Node 20+ hoặc Docker; port 3011 phải trống.
- API `https://api.thegioithietbi.online` vẫn truy cập được từ người dùng.

### Cấu hình môi trường

`NEXT_PUBLIC_GATEWAY_URL` được inline vào bundle khi build, nên phải có trước `npm run build`:

```bash
cd customer-shop
cp .env.example .env.local
```

Sửa `.env.local`:

```env
NEXT_PUBLIC_GATEWAY_URL=https://api.thegioithietbi.online
```

Không commit `.env.local`.

### Build và chạy (không Docker)

```bash
cd customer-shop
npm ci
npm run build
npm start
```

`npm start` chạy ở port 3011. Giữ tiến trình bằng pm2/systemd/container cùng cách web hiện tại đang được giữ sống.

Nếu server không có Node, cần tách riêng phương án static export; với cấu hình nginx proxy đang dùng thì ưu tiên chạy Node.

### Docker

```bash
docker build -t customer-shop:local --build-arg NEXT_PUBLIC_GATEWAY_URL=https://api.thegioithietbi.online -f customer-shop/Dockerfile customer-shop
docker run -d --name customer-shop --restart unless-stopped -p 3011:3011 customer-shop:local
```

### Cấu hình nginx

Thêm block riêng cho subdomain, không sửa block `thegioithietbi.online` và `api.thegioithietbi.online`. Đường dẫn cert có thể khác tuỳ môi trường.

```nginx
server {
  listen 80;
  server_name shop.thegioithietbi.online;
  return 301 https://$host$request_uri;
}

server {
  listen 443 ssl http2;
  server_name shop.thegioithietbi.online;

  ssl_certificate     /etc/letsencrypt/live/shop.thegioithietbi.online/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/shop.thegioithietbi.online/privkey.pem;

  location / {
    proxy_pass http://127.0.0.1:3011;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

Sau khi thêm cấu hình:

```bash
nginx -t
systemctl reload nginx
```

Nếu web dùng Caddy, tạo site block tương đương cho shop với `reverse_proxy 127.0.0.1:3011`.

Cấu hình Caddy đã có sẵn tại `deploy/caddy/Caddyfile`. Nếu Caddy đang quản lý cấu hình tổng:

```bash
caddy validate --config /đường-dẫn/Caddyfile
caddy reload --config /đường-dẫn/Caddyfile
```

Hoặc import `customer-shop/deploy/caddy/Caddyfile` vào Caddyfile tổng. Caddy tự cấp và gia hạn chứng chỉ công khai khi DNS trỏ tới server, port `80`/`443` mở và chứng chỉ có thể được xác thực.

Nếu dùng Cloudflare/CDN: bật SSL mode Full (strict) hoặc dùng cert origin; DNS-01 có thể cần thay cho HTTP-01 nếu proxy chặn port 80.

### Cấp TLS (nếu chưa có)

Ví dụ Certbot với webroot:

```bash
certbot certonly --webroot -w /var/www/html -d shop.thegioithietbi.online
```

Điều chỉnh `-w` theo webroot thực tế và tự động gia hạn. Nếu có CDN, dùng DNS-01 hoặc cert của CDN.

### Kiểm thử

- `curl -I https://shop.thegioithietbi.online` trả 200; chứng chỉ có SAN cho shop (trình duyệt không cảnh báo).
- Mở shop: xem sản phẩm, đăng ký/đăng nhập, thêm giỏ, checkout và tạo order thành công; kiểm tra order có trong hệ thống.
- Kiểm tra `thegioithietbi.online` và `api.thegioithietbi.online` vẫn bình thường.
- Thử trên mobile và mạng khác; không được có mixed content hoặc lỗi CORS.

### Rollback

Disable block nginx của shop, `nginx -t` và reload; dừng process/container 3011. Web và API không ảnh hưởng.

### Lưu ý

- Hai domain dùng key localStorage khác nhau, nên session không chia sẻ: người dùng phải đăng nhập lại trên `shop.thegioithietbi.online`. Đăng nhập chung cần cookie `Domain=.thegioithietbi.online` và sửa cả web/customer-shop, xử lý CSRF/domain cookie; việc này là task riêng.
- customer-shop render phía client (gọi API trong `useEffect`), nên SEO và thumbnail social yếu. Chuyển sang SSR/SEO là task riêng.
- Ảnh sản phẩm load bằng `<img>` từ domain ngoài, không cần cấu hình `remotePatterns` trong `next.config.mjs`. Nếu chuyển sang `next/image` thì cần thêm remote host.
- Build lại mỗi khi đổi `NEXT_PUBLIC_GATEWAY_URL` hoặc mã nguồn.
- Production build bị chặn nếu `NEXT_PUBLIC_GATEWAY_URL` là localhost/127.0.0.1.

## Ngoài phạm vi

- Sửa microservices/gateway.
- Đăng nhập chung giữa 2 domain.
- Chuyển customer-shop sang SSR/SEO.
- Đổi domain/port của web hiện tại.
