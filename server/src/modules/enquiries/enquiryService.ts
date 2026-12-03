import type { ProductService } from "../products/productService.js";
import { HttpError } from "../../http/httpError.js";
import type { EmailSender } from "../email/emailSender.js";
import type { EnquiryInput } from "./enquirySchema.js";

export class EnquiryService {
  constructor(
    private readonly productService: Pick<ProductService, "getProductById">,
    private readonly emailSender: EmailSender,
    private readonly salesInbox: string,
  ) {}

  async submit(enquiry: EnquiryInput): Promise<void> {
    const product = await this.productService.getProductById(enquiry.productId);
    const phoneLine = enquiry.phone ? [`Customer phone: ${enquiry.phone}`] : [];
    const text = [
      `Product: ${product.title} (ID: ${product.id})`,
      `Category: ${product.category}`,
      `Price: ${product.price}`,
      "",
      `Customer name: ${enquiry.name}`,
      `Customer email: ${enquiry.email}`,
      ...phoneLine,
      "",
      "Message:",
      enquiry.message,
    ].join("\n");

    try {
      await this.emailSender.send({
        to: this.salesInbox,
        subject: "Product enquiry",
        text,
      });
    } catch {
      throw new HttpError(502, "EMAIL_FAILED", "Email delivery failed");
    }
  }
}
