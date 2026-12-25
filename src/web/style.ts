/** STYLE is the whole site's look, in light and dark. */
export const STYLE = `
:root {
  color-scheme: light dark;
  --page: light-dark(#f9f9f9, #0b0b0b);
  --card: light-dark(#ffffff, #191919);
  --ink: light-dark(#191919, #efefef);
  --soft: light-dark(#666666, #9c9c9c);
  --line: light-dark(#e7e7e7, #303030);
  --link: light-dark(#1b64be, #6aabf1);
  --c0: light-dark(#257de0, #338ced);
  --c1: light-dark(#f47230, #e76624);
  --c2: light-dark(#00b894, #00a888);
  --c3: light-dark(#f2a600, #d28e05);
  --c4: light-dark(#ee7fac, #e24d8b);
  --c5: light-dark(#008a17, #0aac23);
  --c6: light-dark(#6a4ce2, #9887ef);
  --c7: light-dark(#ec4647, #eb6263);
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--page); color: var(--ink); font: 16px/1.5 system-ui, sans-serif; }
main, header { max-width: 60rem; margin: 0 auto; padding: 1rem; }
header { display: flex; flex-wrap: wrap; gap: .25rem 1.25rem; align-items: baseline; }
header strong { font-size: 1.25rem; margin-right: auto; }
h1 { font-size: 1.5rem; margin: 0; }
h2 { font-size: 1.05rem; margin: 0 0 .75rem; }
a { color: var(--link); }
section { background: var(--card); border: 1px solid var(--line); border-radius: .75rem; padding: 1rem; margin: 1rem 0; }
.soft { color: var(--soft); font-size: .875rem; }
.filters { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin: 1rem 0; }
.filters a { padding: .35rem .75rem; border: 1px solid var(--line); border-radius: 2rem; text-decoration: none; color: var(--ink); background: var(--card); }
.filters a[aria-current] { background: var(--ink); color: var(--card); }
.filters form { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
input, select, button { font: inherit; color: inherit; background: var(--card); border: 1px solid var(--line); border-radius: .5rem; padding: .3rem .6rem; }
button { cursor: pointer; }
:focus-visible { outline: 2px solid var(--link); outline-offset: 2px; }
.wide { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; font-variant-numeric: tabular-nums; }
th, td { padding: .5rem .6rem; text-align: right; border-top: 1px solid var(--line); white-space: nowrap; }
thead th { border-top: 0; color: var(--soft); font-weight: 500; font-size: .875rem; }
th:first-child, td:first-child { text-align: left; }
tbody th { font-weight: 600; white-space: normal; }
.points { font-size: 1.25rem; font-weight: 700; }
.key { display: inline-block; width: .9rem; height: .25rem; border-radius: 1rem; margin-right: .5rem; vertical-align: middle; }
.legend { display: flex; flex-wrap: wrap; gap: .25rem 1rem; font-size: .875rem; color: var(--soft); }
.chart { display: block; width: 100%; min-width: 40rem; height: auto; }
.spark { display: inline-block; vertical-align: middle; fill: var(--soft); }
.chart text { fill: var(--soft); font-size: 12px; }
.chart .grid { stroke: var(--line); }
.chart .line { fill: none; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; }
.chart .hit { fill: transparent; }
.chart .tip { visibility: hidden; pointer-events: none; }
.chart .day:hover .tip { visibility: visible; }
.chart .hair { stroke: var(--soft); }
.chart .box { fill: var(--card); stroke: var(--line); }
.chart .tip .value { fill: var(--ink); font-weight: 700; }
.chart .dot { stroke: var(--card); stroke-width: 2; }
.stack { display: grid; gap: .75rem; justify-items: start; }
.stack p, .stack label { margin: 0; }
.stack input:not([type=checkbox]), .stack select { display: block; width: 18rem; max-width: 100%; }
.check { font-weight: 400; }
summary { cursor: pointer; }
`;
