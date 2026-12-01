/*
 * What the mail status line (Ana Veri Yönetimi) and the mail settings (Entegrasyonlar) read out of `GET /biltim/mail/status`
 * (be-nucleus/src/mail/status.ts, `MailStatusData`).
 *
 * The action layer hands the body over untyped (its success type is open on
 * purpose, see lib/api/endpoints.nucleus.ts), so the line narrows it here
 * instead of casting it: a field that is missing or of the wrong kind makes the
 * whole answer unreadable, rather than showing a made-up zero as if it were a
 * count. The answer may arrive as the status itself or, from an older client
 * layer, wrapped once more as `{ success, data }`; both are read.
 */

/** A JSON value, the widest thing a response body can be. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

type JsonObject = { [key: string]: Json };

export type MailProvider = "azure" | "gmail" | "smtp";

/** How each provider is called on screen. */
export const MAIL_PROVIDER_LABEL: Record<MailProvider, string> = {
  azure: "Azure",
  gmail: "Gmail",
  smtp: "SMTP",
};

export type MailStatusView = {
  /** A provider is configured and can send. */
  available: boolean;
  /**
   * A provider is switched on (on the Entegrasyonlar screen, or by the AZURE_EMAIL_* fallback) whether or not it could start.
   * With `available` false and `packageInstalled` false the server is waiting for `packageName`. False when the server does not say.
   */
  providerConfigured: boolean;
  /** The package of the switched-on provider is installed on the server. True when the server does not say (an older backend). */
  packageInstalled: boolean;
  /** That package (`@azure/communication-email`, `nodemailer`); empty when the server does not say. */
  packageName: string;
  /** The provider that sends, named only while it can. */
  provider: MailProvider | null;
  /** The provider that is switched on, whether or not it can send. Null when none is, or the server does not say. */
  activeProvider: MailProvider | null;
  /** Empty when the provider did not say. */
  senderAddress: string;
  /** How long a plan counts as new, in hours. */
  windowHours: number;
  /** Sends a plan gets before it is reported as failed. */
  maxAttempts: number;
  /** How many days back the expired count looks. */
  expiredDays: number;
  pending: number;
  failed: number;
  expired: number;
};

function isObject(value: Json | null | undefined): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** A whole number of zero or more, or null when the field is not one. */
function countOf(value: Json | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null;
}

/** A flag the server may not send yet: anything but a real boolean reads as `fallback`, so an older backend still shows the old line. */
function flagOf(value: Json | undefined, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function providerOf(value: Json | undefined): MailProvider | null {
  return value === "azure" || value === "gmail" || value === "smtp" ? value : null;
}

/** The status object inside the body, whichever way it arrived. */
function statusObject(body: Json | null | undefined): JsonObject | null {
  if (!isObject(body)) return null;
  const inner = body.data;
  if (isObject(inner) && "available" in inner) return inner;
  return "available" in body ? body : null;
}

export function readMailStatus(body: Json | null | undefined): MailStatusView | null {
  const status = statusObject(body);
  if (!status) return null;
  const available = status.available;
  if (typeof available !== "boolean") return null;
  const windowHours = countOf(status.windowHours);
  const maxAttempts = countOf(status.maxAttempts);
  const expiredDays = countOf(status.expiredDays);
  const pending = countOf(status.pending);
  const failed = countOf(status.failed);
  const expired = countOf(status.expired);
  if (
    windowHours === null ||
    maxAttempts === null ||
    expiredDays === null ||
    pending === null ||
    failed === null ||
    expired === null
  ) {
    return null;
  }
  const sender = status.senderAddress;
  const packageName = status.packageName;
  return {
    available,
    providerConfigured: flagOf(status.providerConfigured, false),
    packageInstalled: flagOf(status.packageInstalled, true),
    packageName: typeof packageName === "string" ? packageName.trim() : "",
    provider: providerOf(status.provider),
    activeProvider: providerOf(status.activeProvider),
    senderAddress: typeof sender === "string" ? sender.trim() : "",
    windowHours,
    maxAttempts,
    expiredDays,
    pending,
    failed,
    expired,
  };
}
