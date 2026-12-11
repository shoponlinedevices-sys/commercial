"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Product = void 0;
class Product {
    constructor(id, name, price, description, image, oldPrice, badge, sku, unit, moq, category, quantityAvailable, timeAvailable = 0) {
        this.id = id;
        this.name = name;
        this.price = price;
        this.description = description;
        this.image = image;
        this.oldPrice = oldPrice;
        this.badge = badge;
        this.sku = sku;
        this.unit = unit;
        this.moq = moq;
        this.category = category;
        this.quantityAvailable = quantityAvailable;
        this.timeAvailable = timeAvailable;
    }
}
exports.Product = Product;
//# sourceMappingURL=product.entity.js.map