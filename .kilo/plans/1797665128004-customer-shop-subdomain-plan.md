# Kế hoạch: chạy customer-shop trên shop.thegioithietbi.online

## Bối cảnh đã xác nhận
- Web hiện tại: Next.js 14, production `npm start` ở port 3009, phục vụ thegioithietbi.online. API dùng `https://api.thegioithietbi.online` (web/.env.local).
- customer-shop: Next.js 14 riêng, port 3011, gọi API qua `NEXT_PUBLIC_GATEWAY_URL` (mặc định localhost:4000). Toàn bộ fetch phía client, JWT lưu localStorage (`customer-shop-token`), không cookie. Không có Dockerfile, `next.config.mjs` rỗng.
- Gateway: CORS `origin: true` + credentials, nên không cần sửa gateway/CORS cho domain mới.
- Cert hiện có `web/ssl/cert.pem` chỉ gồm `thegioithietbi.online` và `www.thegioithietbi.online`, chưa có `shop.thegioithietbi.online` → cần cert mới hoặc bổ sung SAN.

## Quyết định
1. Cùng server, nginx đã có: thêm server block cho `shop.thegioithietbi.online` proxy tới `127.0.0.1:3011`; chạy customer-shop production bằng Node (`npm run build` + `npm start`) và giữ sống như web (pm2/systemd/container nếu web đang dùng).
2. Không đổi DNS/API của web, không set `basePath`/`assetPrefix`; app gọi API tuyệt đối nên domain riêng không ảnh hưởng.
3. Chưa yêu cầu đăng nhập chung giữa hai domain. Nếu cần, phải làm task riêng (cookie domain + sửa cả app).
4. Không đổi microservices/gateway.

## Các bước
### 1. Kiểm tra hiện trạng
- Xác định config nginx của web (proxy tới 3009) để copy pattern; không sửa block apex/api.
- Kiểm tra port 3011 chưa dùng; kiểm tra DNS `shop.thegioithietbi.online` trỏ về IP server (hoặc CNAME nếu có CDN).
- Kiểm tra `https://api.thegioithietbi.online` vẫn mở công khai (web đang dùng).
- Nếu có Cloudflare/CDN: ghi nhớ chế độ SSL; HTTP-01 có thể thất bại nếu proxy bật.

### 2. TLS cho shop
- Cấp cert cho `shop.thegioithietbi.online` (hoặc wildcard `*.thegioithietbi.online` nếu đã có wildcard DNS). Ví dụ Certbot: `certbot certonly --webroot -w /var/www/html -d shop.thegioithietbi.online` (cần port 80 truy cập được, hoặc dùng DNS-01 nếu có CDN).
- Không dùng lại cert hiện tại cho shop vì SAN thiếu.

### 3. Build & chạy customer-shop
```powershell
cd C:\Commercial\customer-shop
Copy-Item .env.example .env.local
# sửa .env.local:
# NEXT_PUBLIC_GATEWAY_URL=https://api.thegioithietbi.online
npm ci
npm run build
```
- Chạy production: `npm start` (mặc định 3011) dưới pm2/systemd/container, cùng cách web được giữ sống.
- Lưu ý: `NEXT_PUBLIC_*` được inline vào bundle lúc build; nếu đổi URL/API phải build lại.
- Nếu server không có Node: build static export (`output: 'export'`) và phục vụ `out/` bằng nginx; với cấu hình nginx proxy đang dùng thì ưu tiên chạy Node.

### 4. Cấu hình nginx (ví dụ)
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
- `nginx -t` rồi `systemctl reload nginx`.
- Không proxy API qua shop; API vẫn là api.thegioithietbi.online.
- Nếu web đang Caddy: tạo site block tương đương cho shop (reverse_proxy 127.0.0.1:3011).

### 5. Kiểm thử
- `curl -I https://shop.thegioithietbi.online` → 200; cert SAN có shop (hoặc trình duyệt không cảnh báo).
- Mở shop: xem sản phẩm, đăng ký/đăng nhập, thêm giỏ, checkout → tạo order thành công; kiểm tra order có trong hệ thống/web.
- Kiểm tra apex thegioithietbi.online vẫn bình thường và api vẫn ổn.
- Thử trên mobile và mạng khác; kiểm tra không mixed content, không lỗi CORS.

### 6. Dừng/rollback
- Disable server block shop, `nginx -t` + reload; dừng process 3011. Web/api không ảnh hưởng.

## Rủi ro & lưu ý
- Session riêng: hai domain dùng key localStorage khác nhau → user phải đăng nhập lại trên shop. Đăng nhập chung cần cookie `Domain=.thegioithietbi.online` và sửa cả web/customer-shop, xử lý CSRF/domain cookie — ngoài phạm vi.
- customer-shop là client-rendered (đẩy sản phẩm bằng `useEffect`), nên SEO/thumbnail social yếu; nếu cần SSR/SEO thì task riêng.
- Không có Dockerfile: build trên server hoặc bổ sung Dockerfile (kiểu web/Dockerfile) nếu muốn deploy container hóa.
- Ảnh sản phẩm load bằng `<img>` từ domain ngoài, không cần `remotePatterns`; nếu chuyển sang `next/image` thì cần cấu hình remote host.
- Nếu nginx hiện phục vụ web bằng static file thay vì proxy, vẫn giữ nguyên block apex và chỉ thêm block shop proxy 3011.

## Ngoài phạm vi
- Sửa microservices/gateway.
- Đăng nhập chung giữa 2 domain.
- Chuyển customer-shop sang SSR/SEO.
- Đổi domain/port của web hiện tại.
