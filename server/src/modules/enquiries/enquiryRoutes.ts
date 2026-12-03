import { Router } from "express";
import { enquirySchema } from "./enquirySchema.js";
import { EnquiryService } from "./enquiryService.js";
import { createEnquiryRateLimiter } from "./enquiryRateLimiter.js";

export function createEnquiryRouter(service: EnquiryService): Router {
  const router = Router();

  router.post("/", createEnquiryRateLimiter(), async (request, response) => {
    const enquiry = enquirySchema.parse(request.body);
    await service.submit(enquiry);
    response.status(201).json({
      message: "Your enquiry has been submitted successfully.",
    });
  });

  return router;
}
