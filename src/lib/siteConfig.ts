const DEFAULT_SITE_URL = "https://fluffnii.workers.dev";

const RAW_SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL;
const HAS_PROTOCOL =
  RAW_SITE_URL.toLowerCase().startsWith("https://") ||
  RAW_SITE_URL.toLowerCase().startsWith("http://");

export const SITE_URL = (
  HAS_PROTOCOL ? RAW_SITE_URL : `https://${RAW_SITE_URL}`
).replace(/\/+$/, "");

export function resolveMetadataBase(): URL {
  try {
    return new URL(SITE_URL);
  } catch {
    return new URL(DEFAULT_SITE_URL);
  }
}

export const SITE_METADATA_URL = resolveMetadataBase();
export const SITE_ORIGIN = SITE_METADATA_URL.origin;
export const SITE_HOSTNAME = SITE_METADATA_URL.hostname.toLowerCase();

export type SiteLang = "en" | "vi";

export const ROUTE_TITLES: Record<string, Record<SiteLang, string>> = {
  "/": {
    en: "FluffNii - Custom Fursuit Maker",
    vi: "FluffNii - Xưởng làm Fursuit thủ công",
  },
  "/accessories": {
    en: "Accessories — FluffNii Studio",
    vi: "Phụ kiện — FluffNii Studio",
  },
  "/terms": {
    en: "Commission Terms & Policy — FluffNii Studio",
    vi: "Điều khoản & Chính sách — FluffNii Studio",
  },
  "/mentions-legales": {
    en: "Studio Notice & Privacy — FluffNii Studio",
    vi: "Thông tin Xưởng & Quyền riêng tư — FluffNii Studio",
  },
};

/**
 * Strict email validation rejecting ASCII control characters, angle brackets,
 * quotes, backslashes, whitespace, commas, and semicolons.
 */
export const EMAIL_REGEX =
  /^[^\s\u0000-\u001f\u007f@<>"\\,;]+@[^\s\u0000-\u001f\u007f@<>"\\,;]+\.[^\s\u0000-\u001f\u007f@<>"\\,;.]{2,}$/;

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    const host = parsed.hostname;
    return Boolean(
      host &&
        host.includes(".") &&
        !host.startsWith(".") &&
        !host.endsWith(".")
    );
  } catch {
    return false;
  }
}

export const COMMISSION_TYPE_VALUES = [
  "Head",
  "Paws",
  "Tail",
  "Feet",
  "Mini partial",
  "Partial",
  "Only body",
  "Half-body",
  "Fullsuit",
] as const;

export const COMMISSION_TYPE_ALLOWLIST: ReadonlySet<string> = new Set(
  COMMISSION_TYPE_VALUES
);

export const BODY_DTD_OPTIONS: ReadonlySet<string> = new Set([
  "Only body",
  "Half-body",
  "Fullsuit",
]);

export const IS_PRODUCTION = process.env.NODE_ENV === "production";

export const ALLOWED_ORIGINS: ReadonlySet<string> = new Set(
  IS_PRODUCTION
    ? [SITE_ORIGIN]
    : [
        SITE_ORIGIN,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8787",
        "http://127.0.0.1:8787",
      ]
);

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function getRequestHost(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = headers.get("host")?.split(",")[0]?.trim();
  return (forwarded || host || "").toLowerCase();
}

export function getAllowedRecaptchaHosts(headers: Headers): Set<string> {
  const hosts = new Set<string>([SITE_HOSTNAME]);
  const reqHost = getRequestHost(headers);
  if (reqHost) {
    const hostnameOnly = reqHost.replace(/:\d+$/, "");
    if (hostnameOnly) {
      hosts.add(hostnameOnly);
    }
  }
  if (!IS_PRODUCTION) {
    hosts.add("localhost");
    hosts.add("127.0.0.1");
  }
  return hosts;
}

export function isAllowedRequestOrigin(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const originHeader = request.headers.get("origin")?.trim() || "";
  const refererHeader = request.headers.get("referer")?.trim() || "";

  if (originHeader === "null") {
    return false;
  }

  const candidate = originHeader || refererHeader;
  if (!candidate) {
    return !IS_PRODUCTION;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }

  if (ALLOWED_ORIGINS.has(parsed.origin)) {
    return true;
  }

  const parsedHostname = parsed.hostname.toLowerCase();
  if (!IS_PRODUCTION && LOCAL_HOSTNAMES.has(parsedHostname)) {
    return true;
  }

  const reqHost = getRequestHost(request.headers);
  if (reqHost && parsed.host.toLowerCase() === reqHost) {
    const isLocalHost = LOCAL_HOSTNAMES.has(parsedHostname);
    if (isLocalHost || parsed.protocol === "https:") {
      return true;
    }
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    if (forwardedProto && `${forwardedProto}:` === parsed.protocol) {
      return true;
    }
  }

  return false;
}
