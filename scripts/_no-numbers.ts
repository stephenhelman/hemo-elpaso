/**
 * For checks: "does this record hold a phone number?"
 * Records are full of random ids, and a UUID can hold ten digits in a row by chance (about 3% of records with two ids).
 * Ids are taken out first, so the answer never depends on luck.
 */
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
/** A full number however it is written: ten digits, with or without brackets, spaces, dots or dashes between the groups. */
const FULL_NUMBER = /\d{3}\)?[-.\s]*\d{3}[-.\s]*\d{4}/;

/** The record as text, with every random id replaced. */
export const withoutIds = (value: unknown): string => JSON.stringify(value).replace(UUID, "id");
export const holdsPhoneNumber = (value: unknown): boolean => FULL_NUMBER.test(withoutIds(value));
