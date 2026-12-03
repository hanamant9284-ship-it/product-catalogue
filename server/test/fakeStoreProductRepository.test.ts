import { describe, expect, it, vi } from "vitest";
import { mapFakeStoreProduct } from "../src/modules/products/fakeStoreProductMapper.js";
import { FakeStoreProductRepository } from "../src/modules/products/fakeStoreProductRepository.js";

const externalProduct = {
  id: 7,
  title: "Test product",
  description: "A sample item",
  price: 12.5,
  category: "electronics",
  image: "https://images.example/product.jpg",
  rating: { rate: 4.4, count: 18 },
};

describe("Fake Store product mapping and repository", () => {
  it("maps upstream image and rating fields to the internal product shape", () => {
    expect(mapFakeStoreProduct(externalProduct)).toEqual({
      id: 7,
      title: "Test product",
      description: "A sample item",
      price: 12.5,
      category: "electronics",
      imageUrl: "https://images.example/product.jpg",
      rating: { average: 4.4, count: 18 },
    });
  });

  it.each(["http://images.example/product.jpg", "https://images.example/product.jpg"])(
    "accepts HTTP image URLs (%s)",
    (image) => {
      expect(mapFakeStoreProduct({ ...externalProduct, image }).imageUrl).toBe(image);
    },
  );

  it.each([
    "javascript:alert(1)",
    "data:image/svg+xml,<svg></svg>",
    "ftp://images.example/product.jpg",
  ])("rejects non-HTTP image URLs (%s)", (image) => {
    expect(() => mapFakeStoreProduct({ ...externalProduct, image })).toThrow(
      expect.objectContaining({ status: 502, code: "UPSTREAM_UNAVAILABLE" }),
    );
  });

  it("rejects malformed upstream product data as an upstream failure", () => {
    expect(() => mapFakeStoreProduct({ ...externalProduct, image: "not a URL" })).toThrow(
      expect.objectContaining({ status: 502, code: "UPSTREAM_UNAVAILABLE" }),
    );
  });

  it("requests the configured products URL and caches the result for 60 seconds", async () => {
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async () => {
      return new Response(JSON.stringify([externalProduct]), { status: 200 });
    });
    let now = 0;
    const repository = new FakeStoreProductRepository(
      "https://catalogue.example/api/",
      fetcher,
      () => now,
    );

    await repository.findAll();
    await repository.findById(7);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      new URL("https://catalogue.example/api/products"),
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );

    now = 60_001;
    await repository.findAll();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("maps upstream HTTP failures to a safe 502 error", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("private upstream detail", { status: 503 }));
    const repository = new FakeStoreProductRepository("https://catalogue.example", fetcher);

    await expect(repository.findAll()).rejects.toMatchObject({
      status: 502,
      code: "UPSTREAM_UNAVAILABLE",
      message: "Product catalogue is unavailable",
    });
  });

  it("maps network and timeout failures to a safe 502 error", async () => {
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("private network detail"));
    const repository = new FakeStoreProductRepository("https://catalogue.example", fetcher);

    await expect(repository.findAll()).rejects.toMatchObject({
      status: 502,
      code: "UPSTREAM_UNAVAILABLE",
      message: "Product catalogue is unavailable",
    });
  });
});
