"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProductService = void 0;
const common_1 = require("@nestjs/common");
const product_repository_1 = require("../../domain/product/product.repository");
const product_grpc_client_1 = require("../../infrastructure/grpc/product-grpc.client");
let ProductService = class ProductService {
    constructor(productRepository, productService) {
        this.productRepository = productRepository;
        this.productService = productService;
    }
    async findAll(input) {
        return this.productService.findAll(input);
    }
    async getProducts(input) {
        return this.productService.getProducts(input);
    }
    async getFeaturedProducts() {
        return this.productService.getFeaturedProducts();
    }
    async findOne(id) {
        return this.productService.findOne(id);
    }
    async findByCategory(categoryId) {
        const result = await this.productService.findByCategory(categoryId);
        if (result && result.products) {
            return result.products;
        }
        return [];
    }
    async groupedByCategory(filters) {
        return await this.productService.groupedByCategory(filters);
    }
    create(data) {
        return this.productService.create(data);
    }
};
exports.ProductService = ProductService;
exports.ProductService = ProductService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [product_repository_1.ProductRepository,
        product_grpc_client_1.ProductGrpcClient])
], ProductService);
//# sourceMappingURL=product.service.js.map