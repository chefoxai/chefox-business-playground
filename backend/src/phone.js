export function normalizePhone(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 13 && digits.startsWith("8801")) return "0" + digits.slice(3);
  if (digits.length === 15 && digits.startsWith("008801")) return "0" + digits.slice(5);
  return digits;
}
