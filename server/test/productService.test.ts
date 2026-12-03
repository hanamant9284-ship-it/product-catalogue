import { describe, expect, it } from "vitest";
import { HttpError } from "../src/http/httpError.js";
import type { Product } from "../src/modules/products/product.js";
import type { ProductRepository } from "../src/modules/products/productRepository.js";
import { ProductService } from "../src/modules/products/productService.js";

const products: Product[] = [
  product(1, "Red mug", "A ceramic cup", "electronics", 4.8, 10),
  product(2, "Blue mug", "A glazed cup", "electronics", 4.8, 15),
  product(3, "Desk lamp", "Bright reading light", "electronics", 3.5, 90),
  product(4, "Tea pot", "A kitchen item", "electronics", 4, 100),
  product(5, "Travel mug", "Keeps drinks warm", "electronics", 4.8, 15),
  product(6, "Coat", "Warm outerwear", "clothing", 2, 200),
];

class MemoryProductRepository implements ProductRepository {
  constructor(private readonly items: Product[]) {}

  async findAll(): Promise<Product[]> {
    return this.items;
  }

  async findById(id: number): Promise<Product | null> {
    return this.items.find((item) => item.id === id) ?? null;
  }

  async findByCategory(category: string): Promise<Product[]> {
    return this.items.filter((item) => item.category === category);
  }
}

describe("ProductService", () => {
  it("keeps configured featured order, skips missing and duplicate ids, then fills by rating", async () => {
    const service = new ProductService(new MemoryProductRepository(products), [3, 99, 1, 3]);

    const featured = await service.getFeaturedProducts();

    expect(featured.map((item) => item.id)).toEqual([3, 1, 2, 5, 4]);
    expect(featured).toHaveLength(5);
  });

  it("uses the rating fallback when no featured IDs are configured", async () => {
    const service = new ProductService(new MemoryProductRepository(products), []);

    const featured = await service.getFeaturedProducts();

    expect(featured.map((item) => item.id)).toEqual([2, 5, 1, 4, 3]);
  });

  it("returns empty results for an empty product catalogue", async () => {
    const service = new ProductService(new MemoryProductRepository([]), []);

    await expect(service.getFeaturedProducts()).resolves.toEqual([]);
    await expect(service.getCategories()).resolves.toEqual([]);
    await expect(service.getCategoryProducts("electronics")).resolves.toEqual({
      topRated: [],
      others: [],
    });
    await expect(service.searchProducts("anything")).resolves.toEqual([]);
  });

  it("sorts category products by rating, rating count, then id and splits after four", async () => {
    const service = new ProductService(new MemoryProductRepository(products), []);

    const result = await service.getCategoryProducts("electronics");

    expect(result.topRated.map((item) => item.id)).toEqual([2, 5, 1, 4]);
    expect(result.others.map((item) => item.id)).toEqual([3]);
  });

  it("returns unique sorted categories", async () => {
    const service = new ProductService(new MemoryProductRepository(products), []);

    await expect(service.getCategories()).resolves.toEqual(["clothing", "electronics"]);
  });

  it("searches title and description case-insensitively and returns no-match results", async () => {
    const service = new ProductService(new MemoryProductRepository(products), []);

    await expect(service.searchProducts("MUG")).resolves.toHaveLength(3);
    await expect(service.searchProducts("READING LIGHT")).resolves.toEqual([products[2]]);
    await expect(service.searchProducts("not present")).resolves.toEqual([]);
    await expect(service.searchProducts("   ")).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
    });
  });

  it("returns 404 when a product is not found", async () => {
    const service = new ProductService(new MemoryProductRepository(products), []);

    await expect(service.getProductById(99)).rejects.toBeInstanceOf(HttpError);
    await expect(service.getProductById(99)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });
});

function product(
  id: number,
  title: string,
  description: string,
  category: string,
  average: number,
  count: number,
): Product {
  return {
    id,
    title,
    description,
    price: 10,
    category,
    imageUrl: `https://images.example/${id}.jpg`,
    rating: { average, count },
  };
}
