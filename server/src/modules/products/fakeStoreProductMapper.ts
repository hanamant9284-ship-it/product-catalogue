import { z } from "zod";
import { HttpError } from "../../http/httpError.js";
import type { Product } from "./product.js";

const fakeStoreProductSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  description: z.string(),
  price: z.number().nonnegative(),
  category: z.string(),
  image: z.url({ protocol: /^https?$/ }),
  rating: z.object({
    rate: z.number().nonnegative(),
    count: z.number().int().nonnegative(),
  }),
});

export function mapFakeStoreProduct(value: unknown): Product {
  const result = fakeStoreProductSchema.safeParse(value);
  if (!result.success) {
    throw new HttpError(502, "UPSTREAM_UNAVAILABLE", "Product catalogue is unavailable");
  }

  const product = result.data;
  return {
    id: product.id,
    title: product.title,
    description: product.description,
    price: product.price,
    category: product.category,
    imageUrl: product.image,
    rating: {
      average: product.rating.rate,
      count: product.rating.count,
    },
  };
}
