import { loadBoard } from "./board.ts";
import { dateIn } from "./dates.ts";
import { loadActions, loadGame } from "./game.ts";
import { parsePeriod, parseRange } from "./range.ts";
import { boardPage } from "./web/board-page.ts";
import { html } from "./web/html.ts";
import { page, SAFETY, stylesheet } from "./web/page.ts";

/** Visit is what a request needs besides itself. */
export interface Visit {
  db: D1Database;
  /** Who signed in. Null when the request didn't come through Access. */
  email: string | null;
  now: Date;
}

/** handle answers a request to the site. Nobody gets in without signing in. */
export async function handle(
  request: Request,
  visit: Visit,
): Promise<Response> {
  if (!visit.email) return locked();
  const url = new URL(request.url);
  const isApi = url.pathname === "/api/leaderboard";
  if (request.method !== "GET") return new Response(null, { status: 405 });
  if (url.pathname === "/style.css") return stylesheet();
  if (url.pathname !== "/" && !isApi) {
    return new Response("Not found", { status: 404, headers: SAFETY });
  }
  try {
    return await leaderboard(url.searchParams, visit, isApi);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    const { message } = error;
    if (isApi) return json({ error: message }, 400);
    const link = html`<p>${message}</p>
      <a href="/">Back to this week</a>`;
    return page({ name: "Outpost" }, "Wrong dates", link, 400);
  }
}

async function leaderboard(
  query: URLSearchParams,
  { db, now }: Visit,
  isApi: boolean,
): Promise<Response> {
  const [game, actions] = await Promise.all([loadGame(db), loadActions(db)]);
  const today = dateIn(game.timeZone, now);
  const board = await loadBoard(db, parseRange(query, today), today);
  if (isApi) return json({ game: game.name, ...board });
  return boardPage({ game, actions, board, period: parsePeriod(query) });
}

function json(value: unknown, status = 200): Response {
  return Response.json(value, { status, headers: SAFETY });
}

function locked(): Response {
  const text = "This game is private. Its host must turn on Cloudflare Access.";
  return new Response(text, { status: 403, headers: SAFETY });
}
