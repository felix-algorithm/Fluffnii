import { NextResponse } from "next/server";
import { getCommissionStatus } from "@/lib/commissionStatus";
import {
  BODY_DTD_OPTIONS,
  COMMISSION_TYPE_ALLOWLIST,
  EMAIL_REGEX,
  IS_PRODUCTION,
  getAllowedRecaptchaHosts,
  isAllowedRequestOrigin,
  isValidHttpUrl,
} from "@/lib/siteConfig";

export const runtime = "nodejs";

const DEFAULT_STUDIO_EMAIL = "FluffNii.furries@gmail.com";
const DEFAULT_RESEND_FROM = "FluffNii Studio <onboarding@resend.dev>";
const MAX_BODY_BYTES = 16384;
const MIN_FORM_ELAPSED_MS = 2500;
const MAX_FORM_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_BUCKETS = 2000;
const RESEND_TIMEOUT_MS = 12000;
const RECAPTCHA_VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";
const RECAPTCHA_TIMEOUT_MS = 8000;
const RECAPTCHA_EXPECTED_ACTION = "contact_quote";
const DEFAULT_RECAPTCHA_MIN_SCORE = 0.5;

type ContactLang = "en" | "vi";

type ContactErrorCode =
  | "UNSUPPORTED_MEDIA_TYPE"
  | "FORBIDDEN_ORIGIN"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "INVALID_JSON"
  | "TOO_FAST"
  | "MISSING_FIELDS"
  | "INVALID_EMAIL"
  | "INVALID_REF_LINK"
  | "MISSING_TYPES"
  | "RECAPTCHA_FAILED"
  | "SERVICE_UNAVAILABLE"
  | "SEND_FAILED";

interface ContactPayload {
  name: string;
  species: string;
  email: string;
  phone: string;
  facebook: string;
  refLink: string;
  commissionTypes: string[];
  message: string;
  lang: ContactLang;
}

const rateLimitBuckets = new Map<string, number[]>();

function errorResponse(
  errorCode: ContactErrorCode,
  status: number,
  headers?: HeadersInit
) {
  return NextResponse.json({ ok: false, errorCode }, { status, headers });
}

function cleanSingleLine(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\r\n]+/g, " ").trim().slice(0, maxLen);
}

function cleanMultiLine(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isCloudflareWorkersRuntime(): boolean {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (ua.includes("Cloudflare-Workers")) return true;
  if (
    typeof (globalThis as Record<string, unknown>).WebSocketPair !== "undefined"
  ) {
    return true;
  }
  return Boolean(process.env.CF_PAGES || process.env.WORKERS_CI);
}

function getClientIp(request: Request): string {
  return (
    cleanSingleLine(
      request.headers.get("cf-connecting-ip") ||
        request.headers.get("x-forwarded-for")?.split(",")[0] ||
        "",
      100
    ) || "unknown"
  );
}

function checkRateLimit(clientKey: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  if (rateLimitBuckets.size > RATE_LIMIT_MAX_BUCKETS) {
    for (const [key, timestamps] of rateLimitBuckets.entries()) {
      const recent = timestamps.filter((ts) => ts > windowStart);
      if (recent.length === 0) {
        rateLimitBuckets.delete(key);
      } else {
        rateLimitBuckets.set(key, recent);
      }
      if (rateLimitBuckets.size <= RATE_LIMIT_MAX_BUCKETS) break;
    }
    while (rateLimitBuckets.size > RATE_LIMIT_MAX_BUCKETS) {
      const oldestKey = rateLimitBuckets.keys().next().value;
      if (oldestKey === undefined) break;
      rateLimitBuckets.delete(oldestKey);
    }
  }

  const existing = rateLimitBuckets.get(clientKey) || [];
  const activeTimestamps = existing.filter((ts) => ts > windowStart);

  if (activeTimestamps.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateLimitBuckets.set(clientKey, activeTimestamps);
    const oldestInWindow = activeTimestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldestInWindow + RATE_LIMIT_WINDOW_MS - now) / 1000)
    );
    return { allowed: false, retryAfterSeconds };
  }

  activeTimestamps.push(now);
  rateLimitBuckets.set(clientKey, activeTimestamps);
  return { allowed: true, retryAfterSeconds: 0 };
}

class PayloadTooLargeError extends Error {
  constructor() {
    super("PAYLOAD_TOO_LARGE");
  }
}

async function readJsonTextWithLimit(
  request: Request,
  maxBytes: number
): Promise<string> {
  const headerLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(headerLength) && headerLength > maxBytes) {
    throw new PayloadTooLargeError();
  }

  if (!request.body) {
    return "";
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new PayloadTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
    }
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder().decode(combined);
}

function formatCommissionList(types: string[]): string {
  return types
    .map((type) =>
      BODY_DTD_OPTIONS.has(type)
        ? `${type} (DTD required after slot approval)`
        : type
    )
    .join(", ");
}

async function verifyRecaptchaV3({
  secretKey,
  token,
  remoteIp,
  minScore,
  allowedHosts,
}: {
  secretKey: string;
  token: string;
  remoteIp: string;
  minScore: number;
  allowedHosts: Set<string>;
}): Promise<boolean> {
  if (!token) return false;
  try {
    const params = new URLSearchParams({
      secret: secretKey,
      response: token,
    });
    if (remoteIp && remoteIp !== "unknown") {
      params.append("remoteip", remoteIp);
    }
    const res = await fetch(RECAPTCHA_VERIFY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
      signal: AbortSignal.timeout(RECAPTCHA_TIMEOUT_MS),
    });
    const data = (await res.json()) as {
      success?: boolean;
      score?: number;
      action?: string;
      hostname?: string;
    };
    const hostOk =
      typeof data?.hostname === "string" &&
      allowedHosts.has(data.hostname.toLowerCase());

    return Boolean(
      res.ok &&
        data?.success === true &&
        data.action === RECAPTCHA_EXPECTED_ACTION &&
        typeof data.score === "number" &&
        data.score >= minScore &&
        hostOk
    );
  } catch {
    return false;
  }
}

function buildEmailContent(payload: ContactPayload, isWaitlist: boolean) {
  const commissionSummary = formatCommissionList(payload.commissionTypes);
  const statusLabel = isWaitlist ? "WAITLIST" : "OPEN";
  const langLabel = payload.lang === "vi" ? "VI" : "EN";
  const subject = isWaitlist
    ? `[FluffNii Waitlist / Future Quote] ${payload.name} — ${payload.species}`
    : `[FluffNii Quote] ${payload.name} — ${payload.species}`;

  const heading = isWaitlist
    ? "FLUFFNII STUDIO — WAITLIST / FUTURE QUOTE INQUIRY"
    : "FLUFFNII STUDIO — NEW QUOTE INQUIRY";

  const text = [
    heading,
    "----------------------------------------",
    `Status: ${statusLabel}`,
    `Language: ${langLabel}`,
    `Name / handle: ${payload.name}`,
    `Character species: ${payload.species}`,
    `Email: ${payload.email}`,
    `Phone number: ${payload.phone || "—"}`,
    `Social / DM: ${payload.facebook || "—"}`,
    `Ref sheet link: ${payload.refLink || "—"}`,
    `Commission type: ${commissionSummary}`,
    "",
    "Project notes:",
    payload.message,
  ].join("\n");

  const rows: [string, string][] = [
    ["Status", statusLabel],
    ["Language", langLabel],
    ["Name or handle", payload.name],
    ["Character species", payload.species],
    ["Email", payload.email],
    ["Phone number", payload.phone || "—"],
    ["Social / DM", payload.facebook || "—"],
    ["Ref sheet link", payload.refLink || "—"],
    ["Commission type", commissionSummary],
  ];

  const htmlRows = rows
    .map(
      ([label, value]) => `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e6dfd1;color:#6e6052;font-size:13px;width:170px;vertical-align:top;">${escapeHtml(label)}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e6dfd1;color:#261f18;font-size:15px;font-weight:500;">${escapeHtml(value)}</td>
        </tr>`
    )
    .join("");

  const badgeTitle = isWaitlist
    ? "FluffNii Studio · Waitlist / Future Quote"
    : "FluffNii Studio · New Quote Request";

  const html = `
    <div style="background:#f6f2e9;padding:24px;font-family:system-ui,-apple-system,sans-serif;color:#261f18;">
      <div style="max-width:640px;margin:0 auto;background:#fdfcf9;border:1px solid #261f18;border-radius:16px;overflow:hidden;">
        <div style="background:#261f18;color:#faf6ee;padding:20px 24px;">
          <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#fcee9f;">${escapeHtml(badgeTitle)}</div>
          <h2 style="margin:6px 0 0;font-size:20px;font-weight:600;color:#faf6ee;">${escapeHtml(payload.name)} — ${escapeHtml(payload.species)}</h2>
        </div>
        <table style="width:100%;border-collapse:collapse;">
          ${htmlRows}
        </table>
        <div style="padding:18px 24px;background:#faf6ee;border-top:1px solid #e6dfd1;">
          <div style="font-size:12px;letter-spacing:0.06em;text-transform:uppercase;color:#6e6052;margin-bottom:8px;">Project notes</div>
          <div style="white-space:pre-wrap;font-size:15px;line-height:1.55;color:#261f18;">${escapeHtml(payload.message)}</div>
        </div>
      </div>
    </div>
  `;

  return { subject, text, html };
}

async function sendViaResend({
  apiKey,
  from,
  to,
  replyTo,
  subject,
  text,
  html,
}: {
  apiKey: string;
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
}) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: replyTo,
      subject,
      text,
      html,
    }),
    signal: AbortSignal.timeout(RESEND_TIMEOUT_MS),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Resend HTTP ${res.status}: ${body}`);
  }
}

async function sendViaSmtp({
  host,
  port,
  user,
  pass,
  to,
  replyName,
  replyEmail,
  subject,
  text,
  html,
}: {
  host: string;
  port: number;
  user: string;
  pass: string;
  to: string;
  replyName: string;
  replyEmail: string;
  subject: string;
  text: string;
  html: string;
}) {
  const { default: nodemailer } = await import("nodemailer");
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  try {
    await transporter.sendMail({
      from: { name: "FluffNii Studio Contact", address: user },
      to,
      replyTo: replyName
        ? { name: replyName, address: replyEmail }
        : replyEmail,
      subject,
      text,
      html,
    });
  } finally {
    transporter.close();
  }
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type")?.trim().toLowerCase() || "";
  const mimeType = contentType.split(";")[0]?.trim() || "";
  if (mimeType !== "application/json") {
    return errorResponse("UNSUPPORTED_MEDIA_TYPE", 415);
  }

  if (!isAllowedRequestOrigin(request)) {
    return errorResponse("FORBIDDEN_ORIGIN", 403);
  }

  const remoteIp = getClientIp(request);
  const rateCheck = checkRateLimit(remoteIp);
  if (!rateCheck.allowed) {
    return errorResponse("RATE_LIMITED", 429, {
      "Retry-After": String(rateCheck.retryAfterSeconds),
    });
  }

  let rawText: string;
  try {
    rawText = await readJsonTextWithLimit(request, MAX_BODY_BYTES);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return errorResponse("PAYLOAD_TOO_LARGE", 413);
    }
    return errorResponse("INVALID_JSON", 400);
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return errorResponse("INVALID_JSON", 400);
  }

  if (!rawBody || typeof rawBody !== "object" || Array.isArray(rawBody)) {
    return errorResponse("INVALID_JSON", 400);
  }

  const record = rawBody as Record<string, unknown>;

  if (cleanSingleLine(record.website, 200)) {
    return NextResponse.json({ ok: true, isWaitlist: false });
  }

  if (
    typeof record.startedAt !== "number" ||
    !Number.isFinite(record.startedAt) ||
    record.startedAt <= 0
  ) {
    return errorResponse("INVALID_JSON", 400);
  }

  const elapsed = Date.now() - record.startedAt;
  if (elapsed < 0 || elapsed > MAX_FORM_AGE_MS) {
    return errorResponse("INVALID_JSON", 400);
  }
  if (elapsed < MIN_FORM_ELAPSED_MS) {
    return errorResponse("TOO_FAST", 400);
  }

  const name = cleanSingleLine(record.name, 120);
  const species = cleanSingleLine(record.species, 120);
  const email = cleanSingleLine(record.email, 200);
  const phone = cleanSingleLine(record.phone, 60);
  const facebook = cleanSingleLine(record.facebook, 300);
  const refLink = cleanSingleLine(record.refLink, 500);
  const message = cleanMultiLine(record.message, 4000);
  const lang: ContactLang = record.lang === "vi" ? "vi" : "en";

  const commissionTypes = Array.isArray(record.commissionTypes)
    ? Array.from(
        new Set(
          record.commissionTypes
            .map((item) => cleanSingleLine(item, 80))
            .filter((item) => COMMISSION_TYPE_ALLOWLIST.has(item))
        )
      ).slice(0, 20)
    : [];

  if (!name || !species || !email || !refLink || !message) {
    return errorResponse("MISSING_FIELDS", 400);
  }

  if (!EMAIL_REGEX.test(email)) {
    return errorResponse("INVALID_EMAIL", 400);
  }

  if (!isValidHttpUrl(refLink)) {
    return errorResponse("INVALID_REF_LINK", 400);
  }

  if (commissionTypes.length === 0) {
    return errorResponse("MISSING_TYPES", 400);
  }

  const recaptchaSiteKey =
    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() || "";
  const hasRecaptchaSiteKey = Boolean(
    recaptchaSiteKey && !recaptchaSiteKey.startsWith("your_")
  );
  const recaptchaSecret = process.env.RECAPTCHA_SECRET_KEY?.trim() || "";
  const hasRecaptchaSecret = Boolean(
    recaptchaSecret && !recaptchaSecret.startsWith("your_")
  );

  if ((IS_PRODUCTION || hasRecaptchaSiteKey) && !hasRecaptchaSecret) {
    console.error(
      "[api/contact] Missing RECAPTCHA_SECRET_KEY; failing closed."
    );
    return errorResponse("SERVICE_UNAVAILABLE", 503);
  }

  const parsedMinScore = Number(process.env.RECAPTCHA_MIN_SCORE);
  const minScore =
    Number.isFinite(parsedMinScore) &&
    parsedMinScore >= 0.1 &&
    parsedMinScore <= 0.9
      ? parsedMinScore
      : DEFAULT_RECAPTCHA_MIN_SCORE;

  if (hasRecaptchaSecret) {
    const recaptchaToken = cleanSingleLine(record.recaptchaToken, 4096);
    const recaptchaOk = await verifyRecaptchaV3({
      secretKey: recaptchaSecret,
      token: recaptchaToken,
      remoteIp,
      minScore,
      allowedHosts: getAllowedRecaptchaHosts(request.headers),
    });
    if (!recaptchaOk) {
      return errorResponse("RECAPTCHA_FAILED", 400);
    }
  }

  const payload: ContactPayload = {
    name,
    species,
    email,
    phone,
    facebook,
    refLink,
    commissionTypes,
    message,
    lang,
  };

  const studioEmail =
    process.env.STUDIO_TO_EMAIL?.trim() || DEFAULT_STUDIO_EMAIL;
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const hasResend = Boolean(resendApiKey && !resendApiKey.startsWith("re_your_"));

  const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const parsedPort = Number(process.env.SMTP_PORT || 465);
  const smtpPort = Number.isFinite(parsedPort) ? parsedPort : 465;
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, "").trim();
  const hasSmtp = Boolean(smtpUser && smtpPass && !smtpPass.startsWith("your_"));

  if (!hasResend) {
    if (isCloudflareWorkersRuntime()) {
      console.error(
        "[api/contact] SMTP unsupported on Cloudflare Workers; configure RESEND_API_KEY."
      );
      return errorResponse("SERVICE_UNAVAILABLE", 503);
    }

    if (!hasSmtp) {
      console.error(
        "[api/contact] Missing email provider credentials (RESEND_API_KEY or SMTP_USER/SMTP_PASS)."
      );
      return errorResponse("SERVICE_UNAVAILABLE", 503);
    }
  }

  const { open } = getCommissionStatus();
  const isWaitlist = !open;
  const { subject, text, html } = buildEmailContent(payload, isWaitlist);
  const replyName = payload.name
    .replace(/[\u0000-\u001f\u007f"<>\\]/g, "")
    .trim();

  try {
    if (hasResend && resendApiKey) {
      await sendViaResend({
        apiKey: resendApiKey,
        from: process.env.RESEND_FROM?.trim() || DEFAULT_RESEND_FROM,
        to: studioEmail,
        replyTo: payload.email,
        subject,
        text,
        html,
      });
    } else if (smtpUser && smtpPass) {
      await sendViaSmtp({
        host: smtpHost,
        port: smtpPort,
        user: smtpUser,
        pass: smtpPass,
        to: studioEmail,
        replyName,
        replyEmail: payload.email,
        subject,
        text,
        html,
      });
    }

    return NextResponse.json({ ok: true, isWaitlist });
  } catch (err) {
    console.error("[api/contact] Failed to send email:", err);
    return errorResponse("SEND_FAILED", 500);
  }
}
