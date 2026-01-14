export const PORT = Number(process.env.PORT || 5179);
export const LOG_SDP = String(process.env.LOG_SDP || "false").toLowerCase() === "true";
export const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 200);
export const RATE_LIMIT_WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS || 10000);
export const SERVER_VERSION = "0.1.0";
