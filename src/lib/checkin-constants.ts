/** Client-safe constants (src/lib/checkin.ts imports Prisma, which can't ship to the browser). */
/** One party limit everywhere: RSVPs, door registration and check-in. */
export const MAX_PARTY = 30;
export const MAX_HEADCOUNT = MAX_PARTY;
