import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import type { Config } from "../src/config.js";
import { createApp } from "../src/app.js";
import type { Product } from "../src/modules/products/product.js";
import type { ProductRepository } from "../src/modules/products/productRepository.js";
import { FakeStoreProductRepository } from "../src/modules/products/fakeStoreProductRepository.js";

const config: Config = {
  PORT: 3001,
  FRONTEND_ORIGIN: "http://localhost:5173",
  FAKE_STORE_API_URL: "https://fakestoreapi.com",
  FEATURED_PRODUCT_IDS: [2],
  SALES_INBOX: "sales@example.com",
  SMTP_HOST: "localhost",
  SMTP_PORT: 1025,
  SMTP_SECURE: false,
  SMTP_USER: "",
  SMTP_PASSWORD: "",
};

const products: Product[] = [
  {
    id: 1,
    title: "Canvas shoes",
    description: "Comfortable walking shoes",
    price: 20,
    category: "clothing",
    imageUrl: "https://images.example/shoes.jpg",
    rating: { average: 4.5, count: 12 },
  },
  {
    id: 2,
    title: "Blue jacket",
    description: "A warm coat",
    price: 40,
    category: "clothing",
    imageUrl: "https://images.example/jacket.jpg",
    rating: { average: 4.8, count: 8 },
  },
];

class MemoryProductRepository implements ProductRepository {
  async findAll(): Promise<Product[]> {
    return products;
  }

  async findById(id: number): Promise<Product | null> {
    return products.find((product) => product.id === id) ?? null;
  }

  async findByCategory(category: string): Promise<Product[]> {
    return products.filter((product) => product.category === category);
  }
}

describe("Product API routes", () => {
  const app = createApp(config, new MemoryProductRepository());

  it("serves featured products and categories on their static routes", async () => {
    const featured = await request(app).get("/api/products/featured");
    const categories = await request(app).get("/api/categories");

    expect(featured.status).toBe(200);
    expect(featured.body.items.map((product: Product) => product.id)).toEqual([2, 1]);
    expect(categories.status).toBe(200);
    expect(categories.body).toEqual({ items: ["clothing"] });
  });

  it("serves search and category results", async () => {
    const search = await request(app).get("/api/products/search?q=warm");
    const category = await request(app).get("/api/categories/clothing/products");

    expect(search.status).toBe(200);
    expect(search.body.items.map((product: Product) => product.id)).toEqual([2]);
    expect(category.status).toBe(200);
    expect(category.body.topRated.map((product: Product) => product.id)).toEqual([2, 1]);
    expect(category.body.others).toEqual([]);
  });

  it("returns a product, rejects invalid IDs, and returns 404 for missing products", async () => {
    const found = await request(app).get("/api/products/1");
    const invalid = await request(app).get("/api/products/nope");
    const missing = await request(app).get("/api/products/99");

    expect(found.status).toBe(200);
    expect(found.body).toEqual(products[0]);
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe("VALIDATION_ERROR");
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe("NOT_FOUND");
  });

  it("rejects an empty search query", async () => {
    const response = await request(app).get("/api/products/search?q=%20%20");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns a safe 502 response when Fake Store is unavailable", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("private upstream detail", { status: 503 }));
    const failingApp = createApp(
      config,
      new FakeStoreProductRepository(config.FAKE_STORE_API_URL, fetcher),
    );

    const response = await request(failingApp).get("/api/products/featured");

    expect(response.status).toBe(502);
    expect(response.body).toEqual({
      error: {
        code: "UPSTREAM_UNAVAILABLE",
        message: "Product catalogue is unavailable",
      },
    });
    expect(JSON.stringify(response.body)).not.toContain("private upstream detail");
  });

  it("returns a safe 502 for a malformed top-level Fake Store response", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ items: [] }), { status: 200 }));
    const malformedApp = createApp(
      config,
      new FakeStoreProductRepository(config.FAKE_STORE_API_URL, fetcher),
    );

    const response = await request(malformedApp).get("/api/products/featured");

    expect(response.status).toBe(502);
    expect(response.body).toEqual({
      error: {
        code: "UPSTREAM_UNAVAILABLE",
        message: "Product catalogue is unavailable",
      },
    });
  });

  it("returns a safe 502 for a malformed individual Fake Store product", async () => {
    const malformedProduct = {
      id: 1,
      title: "Malformed product",
      description: "Invalid image URL",
      price: 20,
      category: "clothing",
      image: "javascript:alert(1)",
      rating: { rate: 4.5, count: 12 },
    };
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify([malformedProduct]), { status: 200 }));
    const malformedApp = createApp(
      config,
      new FakeStoreProductRepository(config.FAKE_STORE_API_URL, fetcher),
    );

    const response = await request(malformedApp).get("/api/products/featured");

    expect(response.status).toBe(502);
    expect(response.body).toEqual({
      error: {
        code: "UPSTREAM_UNAVAILABLE",
        message: "Product catalogue is unavailable",
      },
    });
  });

  it("returns a safe 502 when the upstream request times out", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValue(new DOMException("private timeout detail", "TimeoutError"));
    const timedOutApp = createApp(
      config,
      new FakeStoreProductRepository(config.FAKE_STORE_API_URL, fetcher),
    );

    const response = await request(timedOutApp).get("/api/products/featured");

    expect(response.status).toBe(502);
    expect(response.body).toEqual({
      error: {
        code: "UPSTREAM_UNAVAILABLE",
        message: "Product catalogue is unavailable",
      },
    });
    expect(JSON.stringify(response.body)).not.toContain("private timeout detail");
  });
});
