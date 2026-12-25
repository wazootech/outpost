/** Html is markup that is safe to send. Plain text in it was escaped. */
export class Html {
  constructor(readonly markup: string) {}
}

/** Part is what a template may hold. */
export type Part = Html | string | number | null | undefined | false | Part[];

/** html builds markup from a template, and escapes every value put in it. */
export function html(texts: TemplateStringsArray, ...parts: Part[]): Html {
  return new Html(
    texts.map((text, index) => text + render(parts[index])).join(""),
  );
}

function render(part: Part): string {
  if (part === null || part === undefined || part === false) return "";
  if (part instanceof Html) return part.markup;
  if (Array.isArray(part)) return part.map(render).join("");
  return String(part)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
