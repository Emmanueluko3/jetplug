export interface AppConfig {
  app: {
    nodeEnv: string;
    port: number;
    appUrl: string;
    corsOrigins: string[];
  };
  auth: {
    jwtSecret: string;
    jwtRefreshSecret: string;
    accessTokenTtl: string;
    refreshTokenTtl: string;
  };
  redis: {
    url: string;
  };
  stripe: {
    secretKey: string;
    webhookSecret: string;
    platformFeePercent: number;
  };
  google: {
    mapsApiKey: string;
  };
  twilio: {
    accountSid: string;
    authToken: string;
    phoneNumber: string;
  };
  fcm: {
    serviceAccountJson: string;
  };
}

function csv(value?: string): string[] {
  return (value ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export default (): AppConfig => ({
  app: {
    nodeEnv: process.env.NODE_ENV ?? "development",
    port: Number(process.env.PORT ?? 4000),
    appUrl: process.env.APP_URL ?? "http://localhost:4000",
    corsOrigins: csv(process.env.CORS_ORIGINS ?? process.env.CORS_ORIGIN),
  },
  auth: {
    jwtSecret: process.env.JWT_SECRET ?? "",
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? "",
    accessTokenTtl: process.env.JWT_ACCESS_EXPIRES_IN ?? process.env.JWT_EXPIRES_IN ?? "15m",
    refreshTokenTtl: process.env.JWT_REFRESH_EXPIRES_IN ?? "30d",
  },
  redis: {
    url: process.env.REDIS_URL ?? "redis://localhost:6379",
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY ?? "",
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
    platformFeePercent: Number(process.env.STRIPE_PLATFORM_FEE_PERCENT ?? 10),
  },
  google: {
    mapsApiKey: process.env.GOOGLE_MAPS_API_KEY ?? "",
  },
  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID ?? "",
    authToken: process.env.TWILIO_AUTH_TOKEN ?? "",
    phoneNumber: process.env.TWILIO_PHONE_NUMBER ?? "",
  },
  fcm: {
    serviceAccountJson: process.env.FCM_SERVICE_ACCOUNT_JSON ?? "",
  },
});
