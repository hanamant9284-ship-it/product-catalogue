import type { ZodError } from "zod";

export function validationDetails(error: ZodError): readonly unknown[] {
  return error.issues.map((issue) => ({
    path: issue.path,
    message: issue.message,
  }));
}
