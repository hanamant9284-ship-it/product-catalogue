import { z } from "zod";

export const enquirySchema = z.object({
  productId: z.number().int().positive(),
  name: z.string().trim().min(1, "Name is required").max(100, "Name must be 100 characters or fewer"),
  email: z.email().max(254, "Email must be 254 characters or fewer"),
  phone: z.string().trim().max(30, "Phone must be 30 characters or fewer").optional(),
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(2000, "Message must be 2000 characters or fewer"),
});

export type EnquiryInput = z.infer<typeof enquirySchema>;
