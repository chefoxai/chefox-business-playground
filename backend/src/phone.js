export function normalizePhone(value) {
  const localizedDigits = String(value ?? "").replace(/[\u09E6-\u09EF\u0660-\u0669\u06F0-\u06F9]/g, (digit) => {
    const code = digit.codePointAt(0);
    const zero = code >= 0x09E6 && code <= 0x09EF ? 0x09E6
      : code >= 0x0660 && code <= 0x0669 ? 0x0660 : 0x06F0;
    return String(code - zero);
  });
  const digits = localizedDigits.replace(/\D/g, "");
  if (digits.length === 13 && digits.startsWith("8801")) return "0" + digits.slice(3);
  if (digits.length === 15 && digits.startsWith("008801")) return "0" + digits.slice(5);
  return digits;
}
