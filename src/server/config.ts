import "server-only";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`missing required environment variable ${name}`);
  return v;
}

export type WebConfig = {
  environment: string;
  installationId: string;
  webOrigin: string;
  secureCookies: boolean;
  dbUrl: string;
  libraryUrl: string;
  transferUrl: string;
  serviceName: string;
  serviceKey: string;
};

let cached: WebConfig | undefined;

/** Read lazily so `next build` does not need runtime secrets. */
export function config(): WebConfig {
  if (cached) return cached;
  const webOrigin = new URL(need("PD_WEB_ORIGIN")).origin;
  const isLocal = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(webOrigin);
  if (!webOrigin.startsWith("https://") && !isLocal) throw new Error("PD_WEB_ORIGIN must be https outside localhost");
  const serviceKey = need("PD_SERVICE_KEY");
  if (serviceKey.length < 32) throw new Error("PD_SERVICE_KEY must be at least 32 characters");
  cached = {
    environment: need("PD_ENVIRONMENT"),
    installationId: need("PD_INSTALLATION_ID"),
    webOrigin,
    secureCookies: webOrigin.startsWith("https://"),
    dbUrl: need("PD_WEB_DB_URL"),
    libraryUrl: need("PD_LIBRARY_URL").replace(/\/$/, ""),
    transferUrl: need("PD_TRANSFER_URL").replace(/\/$/, ""),
    serviceName: process.env.PD_SERVICE_NAME ?? "web",
    serviceKey,
  };
  return cached;
}
