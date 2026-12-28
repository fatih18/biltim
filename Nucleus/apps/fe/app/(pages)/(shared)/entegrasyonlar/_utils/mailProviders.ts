import type { MailProvider } from "@/app/_utils/mailStatus";
import { type SlotView, findSlot } from "./secretSlots";
import { mailPortProblem } from "./mailPort";
import type { FieldText } from "./slotText";

/*
 * The mail providers the Entegrasyonlar screen offers and the fields each one
 * needs, matched to nucleus's slots (`email.smtp.*`, `email.azure.*`).
 *
 * SMTP comes first: a Microsoft 365 or Exchange mailbox and its password is
 * what a customer IT department hands out most easily. Azure Communication
 * Services is the second way. Gmail, which nucleus also knows, is not offered:
 * it needs the `googleapis` package, which this install does not carry.
 *
 * Which provider sends is NOT decided here: the server says it
 * (`GET /biltim/mail/status` `activeProvider`), because nucleus reads the
 * switches with defaults this screen cannot see (the AZURE_EMAIL_* fallback).
 */

export type MailProviderKey = "smtp" | "azure";

export type MailFieldDef = {
	key: string;
	kind: "text" | "password" | "connection_string";
	/** Nothing can be sent without it. */
	required: boolean;
	text: FieldText;
	/** Why a typed value cannot be saved, or null. */
	problem?: (value: string) => string | null;
};

export type MailProviderDef = {
	key: MailProviderKey;
	/** Letter mark on the card. */
	mark: string;
	title: string;
	subtitle: string;
	scope: string;
	fields: readonly MailFieldDef[];
};

/** Where nucleus keeps the provider choice (`email.provider`). */
export const MAIL_CHOICE_SCOPE = "email";

const FROM_NAME: MailFieldDef = {
	key: "from_name",
	kind: "text",
	required: false,
	text: {
		label: "Gönderen adı",
		hint: 'Alıcının gelen kutusunda adresin yerine görünen ad. Girilmezse "Biltim 5S".',
		placeholder: "Biltim 5S",
	},
};

const SMTP: MailProviderDef = {
	key: "smtp",
	mark: "@",
	title: "Microsoft 365 / Exchange (SMTP)",
	subtitle: "Kurumsal bir posta kutusu ve şifresiyle gönderir.",
	scope: "email.smtp",
	fields: [
		{
			key: "host",
			kind: "text",
			required: true,
			text: {
				label: "Sunucu",
				hint: "Microsoft 365 için smtp.office365.com. Kurum içi Exchange'de bilgi işlemin verdiği sunucu adı.",
				placeholder: "smtp.office365.com",
			},
		},
		{
			key: "port",
			kind: "text",
			required: false,
			problem: mailPortProblem,
			text: {
				label: "Port",
				hint: "Boş bırakılırsa 587 (STARTTLS). 465 doğrudan TLS demektir.",
				placeholder: "587",
			},
		},
		{
			key: "user",
			kind: "text",
			required: true,
			text: {
				label: "Posta kutusu",
				hint: "Şifrenin ait olduğu adres; postalar bu adresten gider.",
				placeholder: "denetim@firma.com",
			},
		},
		{
			key: "password",
			kind: "password",
			required: true,
			text: {
				label: "Şifre / uygulama şifresi",
				hint: "Hesapta çok adımlı doğrulama varsa Microsoft'un ürettiği uygulama şifresi. Exchange Online'da SMTP AUTH varsayılan olarak kapalıdır ve doğru şifre de reddedilir; bilgi işlem bu posta kutusu için açmalıdır. Kaydedildikten sonra bir daha gösterilmez.",
				placeholder: "Şifreyi yapıştırın",
			},
		},
		{
			key: "sender_address",
			kind: "text",
			required: false,
			text: {
				label: "Gönderen adres (isteğe bağlı)",
				hint: 'Boşsa posta kutusunun kendisi. Başka bir adres yazılırsa posta kutusuna o adres için "Send As" yetkisi verilmiş olmalı.',
				placeholder: "noreply@firma.com",
			},
		},
		FROM_NAME,
	],
};

const AZURE: MailProviderDef = {
	key: "azure",
	mark: "A",
	title: "Azure Communication Services",
	subtitle: "Azure'daki e-posta kaynağının bağlantı dizesiyle gönderir.",
	scope: "email.azure",
	fields: [
		{
			key: "connection_string",
			kind: "connection_string",
			required: true,
			text: {
				label: "Bağlantı dizesi (Connection string)",
				hint: "Azure portalı > Communication Services kaynağı > Settings > Keys > Primary connection string. Kaydedildikten sonra bir daha gösterilmez.",
				placeholder: "endpoint=https://...;accesskey=...",
			},
		},
		{
			key: "sender_address",
			kind: "text",
			required: true,
			text: {
				label: "Gönderen adres (MailFrom)",
				hint: "Email Communication Services kaynağında doğrulanmış alan adının MailFrom adresi.",
				placeholder: "DoNotReply@firma.com",
			},
		},
		FROM_NAME,
	],
};

const BY_KEY: Record<MailProviderKey, MailProviderDef> = {
	smtp: SMTP,
	azure: AZURE,
};

/** In screen order. */
export const MAIL_PROVIDERS: readonly MailProviderDef[] = [SMTP, AZURE];

export function mailProviderDef(key: MailProviderKey): MailProviderDef {
	return BY_KEY[key];
}

export function isMailProviderKey(
	value: MailProvider | null,
): value is MailProviderKey {
	return value === "smtp" || value === "azure";
}

export type MailField = { def: MailFieldDef; slot: SlotView };

/** The provider's fields that the server lists, in screen order. */
export function mailFields(
	slots: readonly SlotView[],
	key: MailProviderKey,
): MailField[] {
	const def = mailProviderDef(key);
	return def.fields.flatMap((field) => {
		const slot = findSlot(slots, def.scope, field.key);
		return slot ? [{ def: field, slot }] : [];
	});
}

/** Labels of the required fields that have a value nowhere; sending cannot be switched on while any is left. */
export function missingMailFields(
	slots: readonly SlotView[],
	key: MailProviderKey,
): string[] {
	const listed = mailFields(slots, key);
	return mailProviderDef(key)
		.fields.filter((field) => field.required)
		.filter((field) => {
			const found = listed.find((entry) => entry.def.key === field.key);
			return !found || found.slot.source === "missing";
		})
		.map((field) => field.text.label);
}
