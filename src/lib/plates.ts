const PLATE_PATTERNS = [
  /^[A-Z]{3}\d{3}$/, // AAA999 autos/camionetas anteriores
  /^[A-Z]{2}\d{3}[A-Z]{2}$/, // AA999AA Mercosur
  /^\d{3}[A-Z]{3}$/, // 999AAA motos anteriores
  /^[A-Z]\d{3}[A-Z]{3}$/, // A999AAA motos Mercosur
];

export function normalizePlate(input: string | null | undefined): string | null {
  if (!input) return null;
  const normalized = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!normalized) return null;
  return PLATE_PATTERNS.some((pattern) => pattern.test(normalized)) ? normalized : null;
}

export function formatPlate(normalized: string): string {
  if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(normalized)) {
    return `${normalized.slice(0, 2)} ${normalized.slice(2, 5)} ${normalized.slice(5)}`;
  }
  if (/^[A-Z]{3}\d{3}$/.test(normalized)) {
    return `${normalized.slice(0, 3)} ${normalized.slice(3)}`;
  }
  if (/^\d{3}[A-Z]{3}$/.test(normalized)) {
    return `${normalized.slice(0, 3)} ${normalized.slice(3)}`;
  }
  if (/^[A-Z]\d{3}[A-Z]{3}$/.test(normalized)) {
    return `${normalized.slice(0, 4)} ${normalized.slice(4)}`;
  }
  return normalized;
}

export function plateKind(normalized: string): "AUTO_OLD" | "AUTO_MERCOSUR" | "MOTO_OLD" | "MOTO_MERCOSUR" | null {
  if (/^[A-Z]{3}\d{3}$/.test(normalized)) return "AUTO_OLD";
  if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(normalized)) return "AUTO_MERCOSUR";
  if (/^\d{3}[A-Z]{3}$/.test(normalized)) return "MOTO_OLD";
  if (/^[A-Z]\d{3}[A-Z]{3}$/.test(normalized)) return "MOTO_MERCOSUR";
  return null;
}
