import { loadBoard } from "./board.ts";
import { dateIn } from "./dates.ts";
import { type Game, loadActions, loadGame } from "./game.ts";
import { hostAction, youAction } from "./actions.ts";
import { findPlayer, loadManualEntries } from "./manage.ts";
import { parsePeriod, parseRange } from "./range.ts";
import { loadPlayerSyncs } from "./sync.ts";
import { boardView } from "./web/board-page.ts";
import { hostPage } from "./web/host-page.ts";
import { type Html, html } from "./web/html.ts";
import { styleFile } from "./web/files.ts";
import { page, SAFETY } from "./web/page.ts";
import { youPage } from "./web/you-page.ts";

/** Visit is what a request needs besides itself. */
export interface Visit {
  db: D1Database;
  /** Who signed in. Null when the request didn't come through Access. */
  email: string | null;
  /** The addresses of the people who run the game, separated by commas. */
  hosts: string;
  now: Date;
  /** Starts reading X again from a date. */
  catchUp: (since: string) => Promise<unknown>;
}

/** SignedIn is a visit by somebody who may be here. */
export interface SignedIn extends Visit {
  email: string;
  isHost: boolean;
  game: Game;
  today: string;
}

/** handle answers a request to the site. Nobody gets in without signing in. */
export async function handle(
  request: Request,
  visit: Visit,
): Promise<Response> {
  const { db, email, hosts, now } = visit;
  if (!email)
    return refuse(
      403,
      "This game is private. Its host must turn on Cloudflare Access.",
    );
  const url = new URL(request.url);
  const file = styleFile(url.pathname);
  if (file) return file;
  const game = await loadGame(db);
  const today = dateIn(game.timeZone, now);
  const isHost = hosts.split(",").some((host) => isSame(host, email));
  const signedIn = { ...visit, email, isHost, game, today };
  if (url.pathname.startsWith("/host") && !isHost) {
    return refuse(403, "Only the host can do this.");
  }
  try {
    if (request.method === "POST") return await change(request, url, signedIn);
    if (request.method !== "GET") return refuse(405, "Not allowed");
    return await show(url, signedIn);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    const { message } = error;
    if (url.pathname.startsWith("/api/")) return json({ error: message }, 400);
    const content = html`<h1>That didn't work</h1>
      <p>${message}.</p>
      <p>Go back to try again, or open the <a href="/">leaderboard</a>.</p>`;
    return page({ name: game.name, host: isHost }, "Problem", content, 400);
  }
}

async function show(url: URL, visit: SignedIn): Promise<Response> {
  const { db, email, game, today, isHost } = visit;
  const framed = (title: string, content: Html) =>
    page({ name: game.name, host: isHost }, title, content);
  const query = url.searchParams;
  switch (url.pathname) {
    case "/api/leaderboard": {
      const board = await loadBoard(db, parseRange(query, today), today);
      return json({ game: game.name, ...board });
    }
    case "/": {
      const period = parsePeriod(query);
      const [board, actions] = await Promise.all([
        loadBoard(db, parseRange(query, today), today),
        loadActions(db),
      ]);
      return framed("Leaderboard", boardView({ actions, board, period }));
    }
    case "/you": {
      const player = await findPlayer(db, email);
      const [actions, manual] = await Promise.all([
        loadActions(db),
        player ? loadManualEntries(db, player.id) : [],
      ]);
      const view = { email, player, actions, manual, today };
      return framed("You", youPage(view));
    }
    case "/host": {
      const [actions, players] = await Promise.all([
        loadActions(db),
        loadPlayerSyncs(db),
      ]);
      return framed("Host", hostPage({ game, actions, players, today }));
    }
    default:
      return refuse(404, "Not found");
  }
}

/** change does what a form asks, then shows the page that the form is on. */
async function change(
  request: Request,
  url: URL,
  visit: SignedIn,
): Promise<Response> {
  // Another site can't send forms in a visitor's name.
  if (request.headers.get("Origin") !== url.origin) {
    return refuse(403, "This form must be sent from the game's own site.");
  }
  const fields = await request.formData();
  const form = (field: string) => String(fields.get(field) ?? "").trim();
  const action = url.pathname.startsWith("/host") ? hostAction : youAction;
  const next = await action(url.pathname, form, visit);
  if (!next) return refuse(404, "Not found");
  return new Response(null, {
    status: 303,
    headers: { Location: next, ...SAFETY },
  });
}

function isSame(one: string, other: string): boolean {
  return one.trim().toLowerCase() === other.trim().toLowerCase();
}

function json(value: unknown, status = 200): Response {
  return Response.json(value, { status, headers: SAFETY });
}

function refuse(status: number, why: string): Response {
  return new Response(why, { status, headers: SAFETY });
}
