import { randomUUID } from 'crypto';

/**
 * Generates 2-letter uppercase initials from an owner's full name:
 * - Empty / whitespace -> "XX"
 * - 1 word (e.g. "Mohnish") -> first 2 letters uppercased ("MO")
 * - 2+ words (e.g. "Ilman Bin...") -> first letter of first word + first letter of last word ("IB")
 */
export function getOwnerInitials(fullName?: string | null): string {
  const words = (fullName ?? '')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z]/g, ''))
    .filter(Boolean);

  if (words.length === 0) return 'XX';
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

/**
 * Generates an uppercase hex segment from a random UUID (e.g. "9F4A2C").
 */
export function shortUuid(length = 6): string {
  return randomUUID().replace(/-/g, '').substring(0, length).toUpperCase();
}

/**
 * Generates a customer code using the BD owner's initials + 6-char short UUID (e.g. "IB-9F4A2C").
 */
export function generateCustomerCode(ownerFullName?: string | null): string {
  return `${getOwnerInitials(ownerFullName)}-${shortUuid(6)}`;
}

/**
 * Generates a project code correlated with its linked customer's code:
 * - `${customerCode}-${shortUuid(4)}` (e.g. "IB-9F4A2C-8D31")
 * - Fallback if customer has no code yet: `${bdInitials}-${shortUuid(6)}`
 */
export function generateProjectCode(
  customerCode: string | null | undefined,
  ownerFullName?: string | null,
): string {
  const base = customerCode?.trim();
  if (base) {
    return `${base}-${shortUuid(4)}`;
  }
  return generateCustomerCode(ownerFullName);
}
