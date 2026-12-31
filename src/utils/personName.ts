import { MAX_NAME_LENGTH } from '@/config/household';

// A member's name as stored: first name and surname, and the two together,
// which is how the app shows them.

export interface PersonName {
  firstName: string;
  lastName: string;
}

/** Splits a full name ("Ana Marija Petrova") into first name and surname: the last word is the surname. */
export function splitName(full: string | null | undefined): PersonName {
  const words = (full ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return { firstName: words[0] ?? '', lastName: '' };
  return { firstName: words.slice(0, -1).join(' '), lastName: words[words.length - 1] };
}

/** Trims and shortens each part. */
export function cleanName({ firstName, lastName }: PersonName): PersonName {
  return {
    firstName: firstName.trim().slice(0, MAX_NAME_LENGTH),
    lastName: lastName.trim().slice(0, MAX_NAME_LENGTH),
  };
}

/** "First Last", or just the one that's there. */
export function fullName({ firstName, lastName }: PersonName): string {
  return [firstName.trim(), lastName.trim()].filter(Boolean).join(' ');
}
