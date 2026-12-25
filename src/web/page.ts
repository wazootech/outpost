import { type Html, html } from "./html.ts";
import { STYLE } from "./style.ts";

/** Frame is what every page shows around its content. */
export interface Frame {
  /** The game's name. */
  name: string;
  /** True shows the link to the host's page. */
  host: boolean;
}

/** page puts a page's content in the site's frame. */
export function page(
  { name, host }: Frame,
  title: string,
  content: Html,
  status = 200,
): Response {
  const { markup } = html`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${title} · ${name}</title>
        <link rel="stylesheet" href="/style.css" />
      </head>
      <body>
        <header>
          <strong>${name}</strong>
          <a href="/">Leaderboard</a>
          <a href="/you">You</a>
          ${host && html`<a href="/host">Host</a>`}
        </header>
        <main>${content}</main>
      </body>
    </html>`;
  return new Response(markup, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", ...SAFETY },
  });
}

/** SAFETY keeps the site private and free of scripts. */
export const SAFETY = {
  "Cache-Control": "private, no-store",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "Referrer-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
};

/** stylesheet serves the site's look. */
export function stylesheet(): Response {
  return new Response(STYLE, {
    headers: { ...SAFETY, "Content-Type": "text/css; charset=utf-8" },
  });
}
