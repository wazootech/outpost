# Agent guidelines

Wazoo's shared rules are in the
[workspace guide](https://github.com/wazootech/workspace/blob/main/AGENTS.md#code-health-standards).
This repository's own:

- Set up with `bun install`. Before pushing, run `bun run ci`.
- This repository is the engine. Never commit a real game's players, scores,
  names, emails or keys: they belong in that game's own deployment. Examples and
  tests use made-up players.
- One deployment is one game. Nothing may assume there is only one, or that it
  is Wazoo's.
- `src/x.ts` decides what scores. X is read only through Monid, behind `XReader`.
- Reading X spends the host's money. Keep the limits in `src/monid.ts` and
  `src/limits.ts`.
- Never store the name or handle of anyone who didn't join.
- Never change a migration that is on `main`. Add a new one.
- The site has no scripts, and every value goes through `html`, which escapes it.
- The site follows the compact style of
  [`DESIGN.md`](https://wazoo.dev/DESIGN.md). `src/web/tokens.css` is a copy of
  wazoo.dev's `design-system/tokens.css`: change it there first. Style with its
  `--wz-*` tokens. `src/web/favicon.svg` is wazoo.dev's too: never edit it here.
