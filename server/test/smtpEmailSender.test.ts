import { beforeEach, describe, expect, it, vi } from "vitest";

const { createTransportMock, sendMailMock } = vi.hoisted(() => ({
  createTransportMock: vi.fn(),
  sendMailMock: vi.fn(),
}));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: createTransportMock,
  },
}));

import { SmtpEmailSender } from "../src/modules/email/smtpEmailSender.js";

const baseConfig = {
  SALES_INBOX: "sales@example.com",
  SMTP_HOST: "localhost",
  SMTP_PORT: 1025,
  SMTP_SECURE: false,
  SMTP_USER: "",
  SMTP_PASSWORD: "",
};

describe("SmtpEmailSender", () => {
  beforeEach(() => {
    createTransportMock.mockReset();
    sendMailMock.mockReset().mockResolvedValue(undefined);
    createTransportMock.mockReturnValue({ sendMail: sendMailMock });
  });

  it("uses configured SMTP settings and sends the configured sales inbox as recipient", async () => {
    const sender = new SmtpEmailSender({
      ...baseConfig,
      SMTP_SECURE: true,
      SMTP_USER: "smtp-user",
      SMTP_PASSWORD: "smtp-password",
    });

    expect(createTransportMock).toHaveBeenCalledWith({
      host: "localhost",
      port: 1025,
      secure: true,
      auth: {
        user: "smtp-user",
        pass: "smtp-password",
      },
    });

    await sender.send({
      to: baseConfig.SALES_INBOX,
      subject: "Product enquiry",
      text: "Enquiry details",
    });

    expect(sendMailMock).toHaveBeenCalledWith({
      from: baseConfig.SALES_INBOX,
      to: baseConfig.SALES_INBOX,
      subject: "Product enquiry",
      text: "Enquiry details",
    });
  });

  it("omits SMTP authentication when credentials are empty", () => {
    new SmtpEmailSender(baseConfig);

    expect(createTransportMock).toHaveBeenCalledWith({
      host: "localhost",
      port: 1025,
      secure: false,
    });
  });
});
