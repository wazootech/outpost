# Host a game

One deployment is one game. Start as many as you like: each has its own
settings file, website and database.

## Before you start

**Know the risk.** X's [guidelines](https://docs.x.com/developer-guidelines) ban
scraping, and in January 2026 X said apps that
[reward people for posting](https://decrypt.co/354736) can't use its API. Outpost
reads X through [Monid](https://monid.ai), which doesn't remove that risk. Tell
your players.

**You need:**

- [Bun](https://bun.sh).
- A Cloudflare account with Zero Trust turned on, for sign-in. Use the Workers
  Paid plan: the Free plan's limits may be too low, and nobody has tested it.
- A Monid account with some credit, and an API key. Reading X costs about
  $0.10 a month for each player. The built-in limits keep it under $0.75.

## Start the game

1. Write its settings. This makes `games/my-game.jsonc`, which Git ignores.

   ```sh
   bun install
   bun run new-game my-game
   ```

1. Put it online. The first deploy also creates the database.

   ```sh
   bunx wrangler login
   bunx wrangler deploy -c games/my-game.jsonc
   bunx wrangler d1 migrations apply DB --remote -c games/my-game.jsonc
   ```

1. Say who runs it, with the address you will sign in with. For more than one
   host, separate the addresses with commas.

   ```sh
   bunx wrangler secret put HOST_EMAIL -c games/my-game.jsonc
   ```

1. Add your Monid key.

   ```sh
   bunx wrangler secret put MONID_API_KEY -c games/my-game.jsonc
   ```

1. Turn on sign-in. In the Cloudflare dashboard, open **Workers & Pages**, your
   game, then **Access**. Choose **Protect this Worker behind Access**, **All
   traffic**, and who may sign in. Until then the site refuses everybody.

1. Open the site. On **Host**, set the name and time zone. On **You**, join.
   Then send your players the address.

New posts show up after the first night. To see earlier ones, use **Catch up** on
the Host page.

## Use your own address

If your domain is on the same Cloudflare account, add these lines to the game's
settings file and deploy again. The sign-in from step 5 covers the new address
too.

```json
"workers_dev": false,
"preview_urls": false,
"routes": [{ "pattern": "game.example.com", "custom_domain": true }]
```

## Update the game

Get the new code, then apply the migrations before you deploy:

```sh
git pull && bun install
bunx wrangler d1 migrations apply DB --remote -c games/my-game.jsonc
bunx wrangler deploy -c games/my-game.jsonc
```

## Try it on your computer

This runs a sample game with made-up players. The `--persist-to` folder keeps it
apart from other local games.

```sh
bun run new-game sample
bun scripts/demo.ts > games/sample.sql
bunx wrangler d1 migrations apply DB --local -c games/sample.jsonc --persist-to .wrangler/sample
bunx wrangler d1 execute DB --local -c games/sample.jsonc --persist-to .wrangler/sample --file games/sample.sql
```

Your computer has no Cloudflare Access, so say who you are in
`games/sample.jsonc`:

```json
"access": { "dev": { "aud": "sample", "identity": { "email": "ada@example.com" } } }
```

```sh
bunx wrangler dev -c games/sample.jsonc --persist-to .wrangler/sample
```
