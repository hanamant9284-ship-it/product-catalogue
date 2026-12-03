import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import type { Config } from "../src/config.js";
import { createApp } from "../src/app.js";
import type { EmailSender } from "../src/modules/email/emailSender.js";
import type { Product } from "../src/modules/products/product.js";
import type { ProductRepository } from "../src/modules/products/productRepository.js";

const config: Config = {
  PORT: 3001,
  FRONTEND_ORIGIN: "http://localhost:5173",
  FAKE_STORE_API_URL: "https://fakestoreapi.com",
  FEATURED_PRODUCT_IDS: [],
  SALES_INBOX: "sales@example.com",
  SMTP_HOST: "localhost",
  SMTP_PORT: 1025,
  SMTP_SECURE: false,
  SMTP_USER: "",
  SMTP_PASSWORD: "",
};

const product: Product = {
  id: 1,
  title: "Canvas shoes",
  description: "Comfortable walking shoes",
  price: 20,
  category: "clothing",
  imageUrl: "https://images.example/shoes.jpg",
  rating: { average: 4.5, count: 12 },
};

const validEnquiry = {
  productId: 1,
  name: "  Customer Name  ",
  email: "customer@example.com",
  phone: " 9876543210 ",
  message: "  I am interested in this product.  ",
};

class MemoryProductRepository implements ProductRepository {
  constructor(private readonly products: Product[] = [product]) {}

  async findAll(): Promise<Product[]> {
    return this.products;
  }

  async findById(id: number): Promise<Product | null> {
    return this.products.find((item) => item.id === id) ?? null;
  }

  async findByCategory(category: string): Promise<Product[]> {
    return this.products.filter((item) => item.category === category);
  }
}

function createMockEmailSender() {
  const send = vi.fn<EmailSender["send"]>().mockResolvedValue(undefined);
  return {
    emailSender: { send },
    send,
  };
}

function createTestApp(
  emailSender: EmailSender,
  products: Product[] = [product],
) {
  return createApp(config, new MemoryProductRepository(products), emailSender);
}

describe("POST /api/enquiries", () => {
  it("sends a validated enquiry and returns 201 after acceptance", async () => {
    const { emailSender, send } = createMockEmailSender();
    const app = createTestApp(emailSender);

    const response = await request(app).post("/api/enquiries").send(validEnquiry);

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      message: "Your enquiry has been submitted successfully.",
    });
    expect(send).toHaveBeenCalledWith({
      to: "sales@example.com",
      subject: "Product enquiry",
      text: [
        "Product: Canvas shoes (ID: 1)",
        "Category: clothing",
        "Price: 20",
        "",
        "Customer name: Customer Name",
        "Customer email: customer@example.com",
        "Customer phone: 9876543210",
        "",
        "Message:",
        "I am interested in this product.",
      ].join("\n"),
    });
  });

  it("returns 400 with field issues when required fields are missing", async () => {
    const { emailSender, send } = createMockEmailSender();
    const response = await request(createTestApp(emailSender)).post("/api/enquiries").send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details.length).toBeGreaterThan(0);
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects an invalid email address", async () => {
    const { emailSender, send } = createMockEmailSender();
    const response = await request(createTestApp(emailSender))
      .post("/api/enquiries")
      .send({ ...validEnquiry, email: "not-an-email" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects an invalid product ID", async () => {
    const { emailSender, send } = createMockEmailSender();
    const response = await request(createTestApp(emailSender))
      .post("/api/enquiries")
      .send({ ...validEnquiry, productId: 0 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(send).not.toHaveBeenCalled();
  });

  it("returns 404 and does not send if the product does not exist", async () => {
    const { emailSender, send } = createMockEmailSender();
    const response = await request(createTestApp(emailSender, []))
      .post("/api/enquiries")
      .send(validEnquiry);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(send).not.toHaveBeenCalled();
  });

  it("returns a safe 502 when the email provider rejects the message", async () => {
    const { emailSender, send } = createMockEmailSender();
    send.mockRejectedValue(new Error("private SMTP credentials"));

    const response = await request(createTestApp(emailSender))
      .post("/api/enquiries")
      .send(validEnquiry);

    expect(response.status).toBe(502);
    expect(response.body).toEqual({
      error: {
        code: "EMAIL_FAILED",
        message: "Email delivery failed",
      },
    });
    expect(JSON.stringify(response.body)).not.toContain("private SMTP credentials");
  });

  it("does not return success until the email sender resolves", async () => {
    let markSendStarted: (() => void) | undefined;
    let acceptEmail: (() => void) | undefined;
    const sendStarted = new Promise<void>((resolve) => {
      markSendStarted = resolve;
    });
    const emailAccepted = new Promise<void>((resolve) => {
      acceptEmail = resolve;
    });
    const send = vi.fn<EmailSender["send"]>(() => {
      markSendStarted?.();
      return emailAccepted;
    });
    const responsePromise = request(createTestApp({ send }))
      .post("/api/enquiries")
      .send(validEnquiry)
      .then((response) => response);

    await sendStarted;
    const earlyResponse = await Promise.race([
      responsePromise.then(() => "responded" as const),
      new Promise<"pending">((resolve) => setTimeout(() => resolve("pending"), 10)),
    ]);
    expect(earlyResponse).toBe("pending");

    acceptEmail?.();
    const response = await responsePromise;
    expect(response.status).toBe(201);
  });

  it("omits the phone line when no phone is provided", async () => {
    const { emailSender, send } = createMockEmailSender();
    const { phone: _phone, ...enquiryWithoutPhone } = validEnquiry;

    const response = await request(createTestApp(emailSender))
      .post("/api/enquiries")
      .send(enquiryWithoutPhone);

    expect(response.status).toBe(201);
    expect(send.mock.calls[0]?.[0].text).not.toContain("Customer phone:");
  });

  it("limits enquiries to five per IP within the in-memory window", async () => {
    const { emailSender, send } = createMockEmailSender();
    const app = createTestApp(emailSender);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const response = await request(app).post("/api/enquiries").send(validEnquiry);
      expect(response.status).toBe(201);
    }

    const limitedResponse = await request(app).post("/api/enquiries").send(validEnquiry);

    expect(limitedResponse.status).toBe(429);
    expect(limitedResponse.body.error.code).toBe("RATE_LIMITED");
    expect(send).toHaveBeenCalledTimes(5);
  });
});
