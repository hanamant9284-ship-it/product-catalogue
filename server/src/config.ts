import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  FRONTEND_ORIGIN: z.string().url(),
  FAKE_STORE_API_URL: z.url(),
  FEATURED_PRODUCT_IDS: z
    .string()
    .default("")
    .transform((value, context) => {
      if (value.trim() === "") {
        return [];
      }

      const ids = value.split(",").map((id) => Number(id.trim()));
      if (ids.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
        context.addIssue({
          code: "custom",
          message: "FEATURED_PRODUCT_IDS must be a comma-separated list of positive integers",
        });
        return z.NEVER;
      }

      return ids;
    }),
  SALES_INBOX: z.email(),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SMTP_SECURE: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  SMTP_USER: z.string().default(""),
  SMTP_PASSWORD: z.string().default(""),
}).superRefine((config, context) => {
  const hasUser = config.SMTP_USER !== "";
  const hasPassword = config.SMTP_PASSWORD !== "";

  if (hasUser !== hasPassword) {
    context.addIssue({
      code: "custom",
      path: [hasUser ? "SMTP_PASSWORD" : "SMTP_USER"],
      message: "SMTP_USER and SMTP_PASSWORD must both be set or both be empty",
    });
  }
});

export type Config = z.infer<typeof envSchema>;

let cachedConfig: Config | undefined;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  if (env === process.env && cachedConfig) {
    return cachedConfig;
  }

  const result = envSchema.safeParse({
    ...env,
    FAKE_STORE_API_URL: env.FAKE_STORE_API_URL ?? env.FAKESTORE_BASE_URL,
  });

  if (!result.success) {
    throw new Error(`Invalid environment configuration: ${z.prettifyError(result.error)}`);
  }

  if (env === process.env) {
    cachedConfig = result.data;
  }

  return result.data;
}
