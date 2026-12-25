# Outpost

A game you host yourself, for people who want to post more and meet people on X.
It reads each player's public posts every night, scores them, and shows who is
improving.

![A leaderboard with three made-up players, their points and a progress chart](docs/sample-game.png)

_A sample game with made-up players._

- **Yours:** each game runs on its host's own Cloudflare account, with its own
  database. Games share nothing.
- **Private:** only people you let in with Cloudflare Access can see it.
- **Opt-in:** players add their own X handle, and can delete everything about
  themselves.
- **Your rules:** the host decides what each action is worth.

To start a game, follow [the hosting guide](docs/hosting.md).

## API

`/api/leaderboard` gives the leaderboard as JSON, to people who are signed in.

| Address                          | Days                                       |
| -------------------------------- | ------------------------------------------ |
| `?period=week`                   | This week. Also `today`, `month`, `all`    |
| `?from=2026-01-01&to=2026-01-31` | Your own dates. Either end can be left out |

## Develop

```sh
bun install && bun run ci
```

Owner: [@EthanThatOneKid](https://github.com/EthanThatOneKid). License:
[MIT](LICENSE). It doesn't cover the Wazoo name or logo.
