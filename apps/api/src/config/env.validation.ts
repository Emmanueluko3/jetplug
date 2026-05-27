import Joi from "joi";

const requiredInProduction = Joi.when("NODE_ENV", {
  is: "production",
  then: Joi.string().required(),
  otherwise: Joi.string().allow("").optional(),
});

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid("development", "test", "production").default("development"),
  PORT: Joi.number().port().default(4000),
  DATABASE_URL: Joi.string().uri({ scheme: ["postgresql", "postgres"] }).required(),
  REDIS_URL: Joi.string().uri({ scheme: ["redis", "rediss"] }).default("redis://localhost:6379"),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default("30d"),
  JWT_EXPIRES_IN: Joi.string().optional(),
  STRIPE_SECRET_KEY: requiredInProduction,
  STRIPE_WEBHOOK_SECRET: requiredInProduction,
  STRIPE_PLATFORM_FEE_PERCENT: Joi.number().min(0).max(100).default(10),
  FCM_SERVICE_ACCOUNT_JSON: requiredInProduction,
  GOOGLE_MAPS_API_KEY: requiredInProduction,
  TWILIO_ACCOUNT_SID: requiredInProduction,
  TWILIO_AUTH_TOKEN: requiredInProduction,
  TWILIO_PHONE_NUMBER: requiredInProduction,
  APP_URL: Joi.string().uri().default("http://localhost:4000"),
  CORS_ORIGINS: Joi.string().default("http://localhost:3000"),
  CORS_ORIGIN: Joi.string().optional(),
});
