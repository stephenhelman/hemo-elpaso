# TeX Gyre Bonum Bold

Brand typeface for the HOEP wordmark (website name next to the icon). **Not used for body text.**

- File: `texgyrebonum-bold.otf`, Version 2.004, from the TeX Gyre distribution (GUST e-foundry, B. Jackowski and J. M. Nowacki), <https://www.gust.org.pl/projects/e-foundry/tex-gyre/bonum>.
- License: GUST Font License (free, commercial use OK); the text is in `GUST-FONT-LICENSE.txt` next to this file, and the font file's own copyright notice is embedded in the font. It is self-hosted via `next/font/local` (`src/lib/fonts.ts`), unmodified, so the "rename derived works" request does not apply.
- The logo files in `public/brand/` have outlined lettering and need no font.

# Google Sans Medium (subset)

Only for the "Sign in with Google" button (`src/components/auth/GoogleSignInButton.tsx`), as Google's branding rules ask.

- File: `google-sans-500-signin.woff2`, from Google Fonts (`family=Google+Sans:wght@500&text=…`), holding only the letters of "Sign in with Google" and "Iniciar sesión con Google". Change the labels and the subset must be fetched again.
- License: SIL Open Font License 1.1, text in `OFL-google-sans.txt`.
- The G logo is `public/brand/google-g.svg`: cut from Google's own button file (`signin-assets.zip`, developers.google.com/identity/branding-guidelines, Light, Android+Web). The button circle around it is left out; the G itself is unchanged. Google's trademark: do not recolor, redraw or resize it away from 20×20.
