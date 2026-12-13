import { BadRequestException, Body, Controller, Get, UseGuards, Param, Post, Query, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { ProductService } from '../../application/product/product.service';
import { JwtAuthGuard } from '../../domain/identity/jwt-auth.guard';
import { Public } from '../../domain/identity/public.decorator';
import { Product } from '../../domain/product/product.entity';
import { IGetProductsGroupedByCategoryRequest, IGetProductsRequest } from '../../../../packages/contracts/model/product/product.model';
import { GetProductsGroupedByCategoryDto } from '../dto/product.dto';

@ApiTags('Products')
@ApiBearerAuth()
@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Public()
  @UseGuards(JwtAuthGuard)
  @Get()
  @ApiOperation({ summary: 'Get all products' })
  @ApiResponse({ status: 200, description: 'List of products retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    if (category) {
      const categoryId = parseInt(category, 10);
      const products = await this.productService.findByCategory(categoryId);
      return { products, total: products.length };
    }

    const parsedLimit = limit === undefined ? undefined : Number(limit);
    const parsedOffset = offset === undefined ? undefined : Number(offset);
    const input: IGetProductsRequest = {
      search,
      limit: parsedLimit !== undefined && Number.isInteger(parsedLimit) && parsedLimit > 0
        ? Math.min(parsedLimit, 100)
        : undefined,
      offset: parsedOffset !== undefined && Number.isInteger(parsedOffset) && parsedOffset >= 0
        ? parsedOffset
        : undefined,
    };
    return this.productService.getProducts(input);
  }

  @Public()
  @UseGuards(JwtAuthGuard)
  @Get('featured-images')
  @ApiOperation({ summary: 'Get featured products with images' })
  @ApiResponse({ status: 200, description: 'Featured products retrieved successfully' })
  async getFeaturedProducts() {
    return this.productService.getFeaturedProducts();
  }

  @Public()
  @UseGuards(JwtAuthGuard)
  @Get('grouped-by-category')
  @ApiOperation({ summary: 'Get products grouped by category' })
  @ApiResponse({ status: 200, description: 'Grouped products retrieved successfully' })
  async groupedByCategory(@Query() query: GetProductsGroupedByCategoryDto) {
    const filters = {
      search: query.search,
      categoryId: query.categoryId === undefined ? undefined : query.categoryId,
      limit: query.limit === undefined ? undefined : query.limit,
      offset: query.offset === undefined ? undefined : query.offset,
    };
    return this.productService.groupedByCategory(filters);
  }

  @Public()
  @UseGuards(JwtAuthGuard)
  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID' })
  @ApiResponse({ status: 200, description: 'Product retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findOne(@Param('id') id: string) {
    return this.productService.findOne(parseInt(id, 10));
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  @ApiOperation({ summary: 'Create a product' })
  create(@Body() body: Omit<Product, 'id'>, @Req() request: any) {
    if (!body.name?.trim() || Number(body.price) < 0) {
      throw new Error('Tên sản phẩm và giá hợp lệ là bắt buộc');
    }
    if (
      body.timeAvailable !== undefined
      && (!Number.isInteger(body.timeAvailable) || body.timeAvailable < 0)
    ) {
      throw new BadRequestException('Thời gian có hàng phải là số nguyên không âm');
    }
    return this.productService.create({ ...body, name: body.name.trim(), price: Number(body.price), createdBy: request.user?.username || request.user?.id || 'gateway' });
  }

  @Public()
  @UseGuards(JwtAuthGuard)
  @Get(':categoryId/products')
  @ApiOperation({ summary: 'Get products by category ID' })
  @ApiResponse({ status: 200, description: 'Products retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  findByCategory(@Param('categoryId') categoryId: number) {
    return this.productService.findByCategory(categoryId);
  }
}
