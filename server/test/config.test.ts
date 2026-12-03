import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

const baseEnvironment: NodeJS.ProcessEnv = {
  FRONTEND_ORIGIN: "http://localhost:5173",
  FAKE_STORE_API_URL: "https://fakestoreapi.com",
  FEATURED_PRODUCT_IDS: "1,2,3",
  SALES_INBOX: "sales@example.com",
  SMTP_HOST: "localhost",
  SMTP_PORT: "1025",
};

describe("SMTP environment configuration", () => {
  it.each([
    ["true", true],
    ["false", false],
  ])("parses SMTP_SECURE=%s as %s", (value, expected) => {
    const config = loadConfig({
      ...baseEnvironment,
      SMTP_SECURE: value,
      SMTP_USER: "",
      SMTP_PASSWORD: "",
    });

    expect(config.SMTP_SECURE).toBe(expected);
  });

  it("accepts configured SMTP authentication", () => {
    const config = loadConfig({
      ...baseEnvironment,
      SMTP_SECURE: "true",
      SMTP_USER: "smtp-user",
      SMTP_PASSWORD: "smtp-password",
    });

    expect(config).toMatchObject({
      SMTP_SECURE: true,
      SMTP_USER: "smtp-user",
      SMTP_PASSWORD: "smtp-password",
    });
  });

  it("rejects partial SMTP authentication configuration", () => {
    expect(() =>
      loadConfig({
        ...baseEnvironment,
        SMTP_USER: "smtp-user",
        SMTP_PASSWORD: "",
      }),
    ).toThrow("SMTP_USER and SMTP_PASSWORD must both be set or both be empty");
  });
});
