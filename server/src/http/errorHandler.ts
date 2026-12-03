import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError } from "./httpError.js";
import { validationDetails } from "./validation.js";

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request",
        details: validationDetails(error),
      },
    });
    return;
  }

  if (error instanceof HttpError) {
    const body: {
      error: {
        code: string;
        message: string;
        details?: readonly unknown[];
      };
    } = {
      error: {
        code: error.code,
        message: error.message,
      },
    };

    if (error.details) {
      body.error.details = error.details;
    }

    response.status(error.status).json(body);
    return;
  }

  console.error(error);
  response.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Internal server error",
    },
  });
};
