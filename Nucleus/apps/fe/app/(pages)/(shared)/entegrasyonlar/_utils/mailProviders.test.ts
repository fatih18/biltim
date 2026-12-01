import { describe, expect, test } from "bun:test";
import type { MailStatusView } from "@/app/_utils/mailStatus";
import { MAIL_PROVIDERS, isMailProviderKey, mailFields, missingMailFields } from "./mailProviders";
import { MAIL_TEST_TEXT, mailStateText, switchConfirmText } from "./mailText";
import { type Json, readSlots } from "./secretSlots";

const slot = (scope: string, key: string, source: string, extra: { [key: string]: Json } = {}): Json => ({
  scope,
  key,
  source,
  secret: key === "password" || key === "connection_string",
  preview: "",
  ...extra,
});

/** As nucleus 0.10.322 lists them on an install where only the SMTP server was entered. */
const BODY: Json = {
  slots: [
    slot("email", "provider", "missing"),
    slot("email.smtp", "enabled", "missing"),
    slot("email.smtp", "host", "db", { value: "smtp.office365.com", version: 1 }),
    slot("email.smtp", "port", "missing"),
    slot("email.smtp", "user", "missing"),
    slot("email.smtp", "password", "missing"),
    slot("email.smtp", "sender_address", "missing"),
    slot("email.smtp", "from_name", "literal", { value: "Biltim 5S" }),
    slot("email.azure", "connection_string", "env", { preview: "••••c2Vj" }),
    slot("email.azure", "enabled", "missing"),
    slot("email.azure", "sender_address", "env", { value: "DoNotReply@firma.example" }),
    slot("email.azure", "from_name", "literal", { value: "Biltim 5S" }),
    slot("email.gmail", "service_account_json", "missing"),
    slot("authentication.oauth.providers.microsoft", "clientId", "missing"),
  ],
};

const slots = readSlots(BODY) ?? [];

describe("mail providers", () => {
  test("SMTP first, then Azure; Gmail is not offered", () => {
    expect(MAIL_PROVIDERS.map((def) => def.key)).toEqual(["smtp", "azure"]);
    expect(isMailProviderKey("gmail")).toBe(false);
    expect(isMailProviderKey("smtp")).toBe(true);
    expect(isMailProviderKey(null)).toBe(false);
  });

  test("each provider shows its own fields in screen order, never the on/off switch", () => {
    expect(mailFields(slots, "smtp").map((field) => field.slot.key)).toEqual(["host", "port", "user", "password", "sender_address", "from_name"]);
    expect(mailFields(slots, "azure").map((field) => field.slot.key)).toEqual(["connection_string", "sender_address", "from_name"]);
  });

  test("a password is stored as a password, a connection string as one", () => {
    const kinds = Object.fromEntries(mailFields(slots, "smtp").map((field) => [field.def.key, field.def.kind]));
    expect(kinds).toMatchObject({ host: "text", password: "password" });
    expect(mailFields(slots, "azure")[0]?.def.kind).toBe("connection_string");
  });

  test("names the required fields still empty; a value from the environment counts as set", () => {
    expect(missingMailFields(slots, "smtp")).toEqual(["Posta kutusu", "Şifre / uygulama şifresi"]);
    expect(missingMailFields(slots, "azure")).toEqual([]);
  });

  test("a required field the server does not list is missing too", () => {
    expect(missingMailFields([], "azure")).toEqual(["Bağlantı dizesi (Connection string)", "Gönderen adres (MailFrom)"]);
  });
});

const VIEW: MailStatusView = {
  available: true,
  providerConfigured: true,
  packageInstalled: true,
  packageName: "nodemailer",
  provider: "smtp",
  activeProvider: "smtp",
  senderAddress: "denetim@firma.example",
  windowHours: 48,
  maxAttempts: 5,
  expiredDays: 30,
  pending: 0,
  failed: 0,
  expired: 0,
};

describe("mail state", () => {
  test("on: names the provider and the sender", () => {
    expect(mailStateText(VIEW)).toMatchObject({ tone: "on", headline: "E-posta gönderimi açık: SMTP, gönderen denetim@firma.example" });
  });

  test("off: says what to do here", () => {
    const text = mailStateText({ ...VIEW, available: false, providerConfigured: false, provider: null, activeProvider: null });
    expect(text.tone).toBe("off");
    expect(text.detail).toContain("Aşağıdan bir sağlayıcı seçin");
  });

  test("a missing package names it and says it is a server job", () => {
    const text = mailStateText({ ...VIEW, available: false, provider: null, packageInstalled: false });
    expect(text.headline).toBe("SMTP seçili ama 'nodemailer' paketi sunucuda kurulu değil");
    expect(text.detail).toContain("sistem yöneticisi");
  });

  test("refused values send the reader to the fields, not to the server", () => {
    const text = mailStateText({ ...VIEW, available: false, provider: null, activeProvider: "azure" });
    expect(text.headline).toBe("Azure seçili ama bu bilgilerle başlatılamadı");
    expect(text.detail).not.toContain("sistem yöneticisi");
  });

  test("the test and the switch say who and what", () => {
    expect(MAIL_TEST_TEXT.ok("a@firma.example")).toContain("a@firma.example adresine gönderildi");
    expect(switchConfirmText("Azure", "SMTP").message).toContain("şu an Azure ile gidiyor");
  });
});
