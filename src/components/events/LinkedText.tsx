import { linkParts } from "@/lib/events/links";

/** Renders [text](address) as links. Everything else is plain text, never HTML. */
export default function LinkedText({ text }: { text: string }) {
  return (
    <>
      {linkParts(text).map((part, i) => {
        if (!part.href) return part.text;
        const web = part.href.toLowerCase().startsWith("https://");
        return (
          <a
            key={i}
            href={part.href}
            className="text-primary underline break-words"
            {...(web ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {part.text}
          </a>
        );
      })}
    </>
  );
}
