import { getLocaleCookie } from "@/lib/locale";
import type { Metadata } from "next";
import { registrationOpen } from "@/lib/registration";
import { defaultImage, pageMetadata } from "@/lib/seo/metadata";
import { getDefaultShareImage } from "@/sanity/data";

export async function generateMetadata(): Promise<Metadata> {
  const lang = (await getLocaleCookie()) === "es" ? "es" : "en";
  const c = lang === "es"
    ? {
        title: "Regístrate para Recibir Información",
        description: "Regístrate para recibir información sobre eventos y servicios de Hemophilia Outreach of El Paso.",
      }
    : {
        title: "Register for Information",
        description: "Register to receive information about Hemophilia Outreach of El Paso events and services.",
      };
  return {
    ...pageMetadata({ lang, path: "/register-info", ...c, image: defaultImage(await getDefaultShareImage(), c.title) }),
    ...(registrationOpen() ? {} : { robots: { index: false, follow: false } }),
  };
}

export default function RegisterInfoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
