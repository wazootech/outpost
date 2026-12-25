import inter from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2";
import plex400 from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2";
import plex600 from "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2";
import favicon from "./favicon.svg" with { type: "text" };
import { SAFETY } from "./page.ts";
import site from "./site.css" with { type: "text" };
import tokens from "./tokens.css" with { type: "text" };

const FONTS: Record<string, ArrayBuffer> = {
  "/fonts/inter.woff2": inter,
  "/fonts/plex-400.woff2": plex400,
  "/fonts/plex-600.woff2": plex600,
};

/** styleFile serves the site's look, icon and fonts. Null when it's none. */
export function styleFile(path: string): Response | null {
  if (path === "/style.css") {
    return new Response(tokens + site, {
      headers: { ...SAFETY, "Content-Type": "text/css; charset=utf-8" },
    });
  }
  if (path === "/favicon.svg") {
    return new Response(favicon, {
      headers: { ...SAFETY, "Content-Type": "image/svg+xml" },
    });
  }
  const font = FONTS[path];
  if (!font) return null;
  return new Response(font, {
    headers: {
      ...SAFETY,
      // Nothing private is in a font, and pages would flicker without it.
      "Cache-Control": "private, max-age=604800",
      "Content-Type": "font/woff2",
    },
  });
}
