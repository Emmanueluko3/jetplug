import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import twilio from "twilio";

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(private readonly config: ConfigService) {}

  async sendOtp(phone: string, code: string): Promise<void> {
    const accountSid = this.config.get<string>("twilio.accountSid");
    const authToken = this.config.get<string>("twilio.authToken");
    const from = this.config.get<string>("twilio.phoneNumber");
    const nodeEnv = this.config.get<string>("app.nodeEnv");

    if (!accountSid || !authToken || !from) {
      if (nodeEnv === "production") {
        throw new ServiceUnavailableException("SMS provider is not configured");
      }

      this.logger.warn("OTP generated without Twilio configured; SMS delivery skipped");
      return;
    }

    await twilio(accountSid, authToken).messages.create({
      to: phone,
      from,
      body: `Your MobilCharge verification code is ${code}. It expires in 10 minutes.`,
    });
  }
}
