import { Router } from "express";
import { z } from "zod";
import type { ProductService } from "./productService.js";

const searchQuerySchema = z.object({
  q: z.string().trim().min(1, "Search query cannot be empty"),
});

const productIdParamsSchema = z.object({
  id: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().positive().safe()),
});

const categoryParamsSchema = z.object({
  category: z.string().trim().min(1),
});

export function createProductRouter(service: ProductService): Router {
  const router = Router();

  router.get("/products/featured", async (_request, response) => {
    response.json({ items: await service.getFeaturedProducts() });
  });

  router.get("/products/search", async (request, response) => {
    const { q } = searchQuerySchema.parse(request.query);
    response.json({ items: await service.searchProducts(q) });
  });

  router.get("/products/:id", async (request, response) => {
    const { id } = productIdParamsSchema.parse(request.params);
    response.json(await service.getProductById(id));
  });

  router.get("/categories", async (_request, response) => {
    response.json({ items: await service.getCategories() });
  });

  router.get("/categories/:category/products", async (request, response) => {
    const { category } = categoryParamsSchema.parse(request.params);
    response.json(await service.getCategoryProducts(category));
  });

  return router;
}
