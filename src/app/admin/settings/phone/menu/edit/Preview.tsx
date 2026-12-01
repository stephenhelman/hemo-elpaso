"use client";

import { MENU_LANGS, type MenuDefinition } from "@/lib/phone/menu/definition";
import { menuScript, openingScript, type Spoken } from "@/lib/phone/menu/script";
import type { BoardLang } from "@/lib/board/language";
import { phoneMenuText } from "@/translation/phoneMenu";
import { phoneMenuEditText } from "@/translation/phoneMenuEdit";
import { card, fill } from "../useMenuRequest";

const heading = "text-xs font-semibold uppercase tracking-wide text-neutral-500";

function Words({ lines }: { lines: Spoken[] }) {
  return (
    <div className="mt-1 space-y-1">
      {lines.map((l, i) => <p key={i} lang={l.lang} className="text-sm text-neutral-900">{l.text}</p>)}
    </div>
  );
}

/** The whole script of the draft as it is typed, in both languages: the same words a test call plays. */
export default function Preview({ menu, locale }: { menu: MenuDefinition; locale: BoardLang }) {
  const t = phoneMenuText[locale], e = phoneMenuEditText[locale].draft;
  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-neutral-900">{e.preview}</h3>
        <p className="text-sm text-neutral-600">{e.previewHelp}</p>
      </div>
      <div className={card}>
        <p className={heading}>{t.opening}</p>
        <Words lines={openingScript()} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {MENU_LANGS.map((lang) => (
          <div key={lang} className="space-y-3">
            <h4 className="font-semibold text-neutral-900">{t.sides[lang]}</h4>
            {menuScript(menu, lang).map((o) => (
              <div key={o.id} className={card}>
                <p className={heading}>{`${fill(t.key, { key: o.key })} · ${t.types[o.outcome.type]}`}</p>
                <Words lines={[o.choice]} />
                {o.outcome.type === "ring" ? (
                  <>
                    <p className={`${heading} mt-3`}>{t.answererHears}</p>
                    <Words lines={[...o.outcome.answererHears.en, ...o.outcome.answererHears.es]} />
                    <p className={`${heading} mt-3`}>{t.noAnswer}</p>
                    <Words lines={o.outcome.unanswered} />
                  </>
                ) : (
                  <>
                    <Words lines={o.outcome.says} />
                    {o.outcome.type === "message" && <p className="mt-1 text-xs text-neutral-500">{t.thenMenu}</p>}
                  </>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
