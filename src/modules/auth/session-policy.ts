export const REFRESH_TOKEN_MAX_AGE_SECONDS = 30 * 60;
export const REFRESH_TOKEN_PATH = "/api";
export const makeRefreshCookieOptions = (production: boolean) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: production,
  path: REFRESH_TOKEN_PATH,
  maxAge: REFRESH_TOKEN_MAX_AGE_SECONDS,
});
