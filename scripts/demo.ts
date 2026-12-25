/**
 * Prints SQL that fills an empty local game with made-up players, to try the
 * site or take a picture of it. Never run it on a real game.
 */
import { addDays, dateIn } from "../src/dates.ts";

const DAYS = 45;
const PEOPLE = [
  { name: "Ada", x: "ada_example", posts: 3, growth: 0.06 },
  { name: "Grace", x: "grace_example", posts: 5, growth: -0.02 },
  { name: "Linus", x: null, posts: 1, growth: 0.02 },
];

const today = dateIn("UTC", new Date());
const values = PEOPLE.flatMap(({ posts, growth }, player) =>
  Array.from({ length: DAYS }, (_, day) => {
    const wave = 1 + Math.sin(day * 1.7 + player * 2) * 0.6;
    const most = Math.max(0, Math.round((posts + growth * day) * wave));
    const date = addDays(today, day - DAYS + 1);
    const row = (action: string, count: number) =>
      count > 0 ? [`(${player + 1}, '${date}', '${action}', ${count})`] : [];
    return [
      ...row("post", most),
      ...row("reply", Math.round(most * 1.5)),
      ...row("conversation", day % (4 + player) === 0 ? 1 : 0),
      ...row("feedback", day === 20 + player * 9 ? 1 : 0),
    ];
  }).flat(),
);
const players = PEOPLE.map(
  ({ name, x }) =>
    `('${name.toLowerCase()}@example.com', '${name}', ${x ? `'${x}'` : "NULL"})`,
);
console.log(`UPDATE game SET name = 'Sample game';
INSERT INTO players (email, name, x) VALUES ${players.join(", ")};
INSERT INTO entries (player_id, date, action, count) VALUES
${values.join(",\n")};`);
