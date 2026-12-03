import { HttpError } from "../../http/httpError.js";
import { mapFakeStoreProduct } from "./fakeStoreProductMapper.js";
import type { Product } from "./product.js";
import type { ProductRepository } from "./productRepository.js";

const PRODUCT_CACHE_TTL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 5_000;

export class FakeStoreProductRepository implements ProductRepository {
  private cachedProducts: Product[] | undefined;
  private cacheExpiresAt = 0;

  constructor(
    private readonly baseUrl: string,
    private readonly fetcher: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  async findAll(): Promise<Product[]> {
    return [...(await this.getProducts())];
  }

  async findById(id: number): Promise<Product | null> {
    const products = await this.getProducts();
    return products.find((product) => product.id === id) ?? null;
  }

  async findByCategory(category: string): Promise<Product[]> {
    const products = await this.getProducts();
    return products.filter((product) => product.category === category);
  }

  private async getProducts(): Promise<Product[]> {
    if (this.cachedProducts && this.now() < this.cacheExpiresAt) {
      return this.cachedProducts;
    }

    const products = await this.fetchProducts();
    this.cachedProducts = products;
    this.cacheExpiresAt = this.now() + PRODUCT_CACHE_TTL_MS;
    return products;
  }

  private async fetchProducts(): Promise<Product[]> {
    let response: Response;
    try {
      const baseUrl = this.baseUrl.replace(/\/+$/, "");
      response = await this.fetcher(new URL(`${baseUrl}/products`), {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw this.upstreamUnavailable();
    }

    if (!response.ok) {
      throw this.upstreamUnavailable();
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      throw this.upstreamUnavailable();
    }

    if (!Array.isArray(payload)) {
      throw this.upstreamUnavailable();
    }

    return payload.map(mapFakeStoreProduct);
  }

  private upstreamUnavailable(): HttpError {
    return new HttpError(502, "UPSTREAM_UNAVAILABLE", "Product catalogue is unavailable");
  }
}
