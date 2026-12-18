import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

function buildCsp(isDev) {
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(isDev ? ["'unsafe-eval'"] : []),
    "https://www.google.com",
    "https://www.gstatic.com",
    "https://www.recaptcha.net",
  ].join(" ");

  const connectSrc = [
    "'self'",
    ...(isDev ? ["ws:", "wss:"] : []),
    "https://www.google.com",
    "https://www.gstatic.com",
    "https://www.recaptcha.net",
  ].join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://www.gstatic.com",
    "font-src 'self' data:",
    `connect-src ${connectSrc}`,
    "frame-src 'self' https://www.google.com https://www.recaptcha.net",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

const nextConfig = async (phase) => {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;

  if (isDev) {
    const { initOpenNextCloudflareForDev } = await import(
      "@opennextjs/cloudflare"
    );
    await initOpenNextCloudflareForDev();
  }

  const csp = buildCsp(isDev);

  return {
    distDir: ".next",
    images: {
      unoptimized: true,
    },
    async headers() {
      return [
        {
          source: "/(.*)",
          headers: [
            {
              key: "X-Frame-Options",
              value: "DENY",
            },
            {
              key: "X-Content-Type-Options",
              value: "nosniff",
            },
            {
              key: "Referrer-Policy",
              value: "strict-origin-when-cross-origin",
            },
            {
              key: "Permissions-Policy",
              value: "camera=(), microphone=(), geolocation=()",
            },
            {
              key: "Strict-Transport-Security",
              value: "max-age=31536000; includeSubDomains",
            },
            {
              key: "Content-Security-Policy",
              value: csp,
            },
          ],
        },
      ];
    },
  };
};

export default nextConfig;
