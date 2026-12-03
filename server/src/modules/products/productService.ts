import { HttpError } from "../../http/httpError.js";
import type { Product } from "./product.js";
import type { ProductRepository } from "./productRepository.js";

export type CategoryProducts = {
  topRated: Product[];
  others: Product[];
};

export class ProductService {
  constructor(
    private readonly repository: ProductRepository,
    private readonly featuredProductIds: readonly number[],
  ) {}

  async getFeaturedProducts(): Promise<Product[]> {
    const products = await this.repository.findAll();
    const productsById = new Map(products.map((product) => [product.id, product]));
    const selected: Product[] = [];
    const selectedIds = new Set<number>();

    for (const id of this.featuredProductIds) {
      const product = productsById.get(id);
      if (product && !selectedIds.has(id) && selected.length < 5) {
        selected.push(product);
        selectedIds.add(id);
      }
    }

    for (const product of sortProductsByRating(products)) {
      if (selected.length === 5) {
        break;
      }
      if (!selectedIds.has(product.id)) {
        selected.push(product);
        selectedIds.add(product.id);
      }
    }

    return selected;
  }

  async getCategories(): Promise<string[]> {
    const products = await this.repository.findAll();
    return [...new Set(products.map((product) => product.category))].sort((a, b) =>
      a.localeCompare(b),
    );
  }

  async getCategoryProducts(category: string): Promise<CategoryProducts> {
    const products = sortProductsByRating(await this.repository.findByCategory(category));
    return {
      topRated: products.slice(0, 4),
      others: products.slice(4),
    };
  }

  async searchProducts(query: string): Promise<Product[]> {
    const normalizedQuery = query.trim().toLowerCase();
    if (normalizedQuery === "") {
      throw new HttpError(400, "VALIDATION_ERROR", "Search query cannot be empty");
    }

    const products = await this.repository.findAll();
    return products.filter(
      (product) =>
        product.title.toLowerCase().includes(normalizedQuery) ||
        product.description.toLowerCase().includes(normalizedQuery),
    );
  }

  async getProductById(id: number): Promise<Product> {
    const product = await this.repository.findById(id);
    if (!product) {
      throw new HttpError(404, "NOT_FOUND", "Product not found");
    }
    return product;
  }
}

function sortProductsByRating(products: readonly Product[]): Product[] {
  return [...products].sort(
    (left, right) =>
      right.rating.average - left.rating.average ||
      right.rating.count - left.rating.count ||
      left.id - right.id,
  );
}
