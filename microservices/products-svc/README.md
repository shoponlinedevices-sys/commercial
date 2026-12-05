# Supplier and product cost records

Apply `migrations/20261123-create-supplier-product-cost-tables.sql` to the
existing MySQL database before deploying this feature. The migration adds
`tbl_supplier` and `tbl_product_cost`; it does not alter `tbl_product`.

The CRM calls Gateway's admin-protected REST API. Gateway forwards the requests
to `products-svc` over the existing ProductService gRPC connection configured
with `PRODUCTS_GRPC_URL`; no supplier or cost data is served through a new
public HTTP endpoint.

The CRM exposes the feature from its **Nhà cung cấp** and **Giá nhập** sidebar
items. Product history is available from the **Lịch sử giá nhập** action in
the CRM product list. These records do not update inventory.

## Run with Docker

From the repository root, build and run the service:

```powershell
docker build -f microservices/products-svc/Dockerfile -t products-svc:local .
docker run -d --name products-svc -p 50053:50053 -p 3003:3003 --env-file microservices/products-svc/.env -e DB_HOST=host.docker.internal products-svc:local
```

The container connects to MySQL on the Windows host through
`host.docker.internal`. Gateway can keep using
`PRODUCTS_GRPC_URL=host.docker.internal:50053`.
