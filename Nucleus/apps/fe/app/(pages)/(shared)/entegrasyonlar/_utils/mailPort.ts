/*
 * nucleus quietly falls back to 587 for a port it cannot read, so a typo must be
 * refused here, before it is stored.
 */
export function mailPortProblem(value: string): string | null {
  const text = value.trim();
  if (text === "") return null;
  const port = /^\d{1,5}$/.test(text) ? Number(text) : 0;
  return port >= 1 && port <= 65535 ? null : "Port 1 ile 65535 arasında bir sayı olmalı (çoğu sunucuda 587).";
}
