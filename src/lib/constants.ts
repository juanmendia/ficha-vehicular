export const CONSENT_VERSION = process.env.CONSENT_VERSION || "2026-12-28.1";
export const SESSION_COOKIE = process.env.SESSION_COOKIE_NAME || "fv_session";
export const SESSION_DAYS = 14;
export const QR_TTL_MINUTES = 15;
export const OTP_TTL_MINUTES = 15;
export const OTP_MAX_ATTEMPTS = 5;
export const GRANT_HOURS = Number(process.env.ACCESS_GRANT_HOURS || 48);
export const EXPRESS_CLAIM_DAYS = 14;

export const VEHICLE_TYPES = ["AUTO", "MOTO", "CAMIONETA", "UTILITARIO", "FLOTA_UNIDAD"] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const SERVICE_CATEGORIES = ["LUBRICENTRO", "GOMERIA", "MECANICA"] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const USER_ROLES = ["ADMIN", "WORKSHOP", "OWNER"] as const;
export type UserRole = (typeof USER_ROLES)[number];
