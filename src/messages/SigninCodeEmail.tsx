import { Heading, Text } from "@react-email/components";
import EmailLayout, { emailH1 } from "./EmailLayout";

/** The sign-in code, in the household's language. Nothing else: no name, no household, no link. */
export const signinSubject = { en: "Your HOEP sign-in code", es: "Su código para iniciar sesión en HOEP" } as const;

const copy = {
  en: { h: "Your sign-in code", before: "Your code is ", after: ". It expires soon. If you didn't ask for it, you can ignore this email." },
  es: { h: "Su código para iniciar sesión", before: "Su código es ", after: ". Vence pronto. Si usted no lo pidió, ignore este correo." },
};

export default function SigninCodeEmail({ lang = "en", code = "" }: { lang: "en" | "es"; code: string }) {
  const t = copy[lang];
  return (
    <EmailLayout preview={signinSubject[lang]} lang={lang}>
      <Heading style={emailH1}>{t.h}</Heading>
      <Text>
        {t.before}
        <strong style={{ fontSize: 20, letterSpacing: 2 }}>{code}</strong>
        {t.after}
      </Text>
    </EmailLayout>
  );
}
