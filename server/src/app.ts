import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { loadConfig, type Config } from "./config.js";
import { errorHandler } from "./http/errorHandler.js";
import { notFoundHandler } from "./http/notFoundHandler.js";
import { EnquiryService } from "./modules/enquiries/enquiryService.js";
import { createEnquiryRouter } from "./modules/enquiries/enquiryRoutes.js";
import type { EmailSender } from "./modules/email/emailSender.js";
import { SmtpEmailSender } from "./modules/email/smtpEmailSender.js";
import { FakeStoreProductRepository } from "./modules/products/fakeStoreProductRepository.js";
import { createProductRouter } from "./modules/products/productRoutes.js";
import { ProductService } from "./modules/products/productService.js";
import type { ProductRepository } from "./modules/products/productRepository.js";

export function createApp(
  config: Config = loadConfig(),
  productRepository: ProductRepository = new FakeStoreProductRepository(config.FAKE_STORE_API_URL),
  emailSender: EmailSender = new SmtpEmailSender(config),
): Express {
  const app = express();

  app.use(helmet());
app.use(cors({
  origin: config.FRONTEND_ORIGIN,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Accept',
    'ngrok-skip-browser-warning',
  ],
}));  

app.use(express.json());

  app.get("/api/health", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });

  const productService = new ProductService(productRepository, config.FEATURED_PRODUCT_IDS);
  app.use("/api", createProductRouter(productService));
  const enquiryService = new EnquiryService(productService, emailSender, config.SALES_INBOX);
  app.use("/api/enquiries", createEnquiryRouter(enquiryService));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
