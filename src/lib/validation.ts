// Validation helpers synchronized with firebase-blueprint.json & firestore.rules

export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const TAPCARE_ID_PATTERN = /^TC-[A-Z0-9\-]+$/;

export function clampStr(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 3 && trimmed.length <= 180 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidPhone(phone: string): boolean {
  const cleaned = phone.trim();
  return cleaned.length >= 6 && cleaned.length <= 20 && /^[0-9+\-\s()]+$/.test(cleaned);
}

export function isValidPinCode(pin: string): boolean {
  return /^[0-9]{4,12}$/.test(pin.trim());
}

export function sanitizeCsvList(items: string[], maxItems = 12, maxItemLen = 200): string[] {
  return items
    .map((s) => s.trim().slice(0, maxItemLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function formatDateSafe(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    return value;
  }
  return '—';
}
