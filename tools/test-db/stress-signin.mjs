// How many people can sign in from one network at once (a school's Wi-Fi is one address), and the sessions for the other tests.
// node stress-signin.mjs [how many]
import { call, keepSessions, passwords, pct, record, sessions, signIn, take, wait } from "./stress-lib.mjs";
const N = Number(process.argv[2]) || 200, pw = passwords(), have = new Map(sessions().map((s) => [s.name, s]));
let todo = Object.keys(pw).slice(0, N).filter((n) => !have.has(n));
const t0 = Date.now(), rounds = [];
while (todo.length && Date.now() - t0 < 560_000) {
  const batch = todo.slice(0, rounds.length ? 15 : 60), at = Date.now();
  const got = await Promise.all(batch.map(async (n) => [n, await signIn(n, pw[n])]));
  for (const [n, s] of got) if (!s.problem) have.set(n, s);
  todo = todo.filter((n) => !have.has(n)); keepSessions([...have.values()]);
  const list = take(), ok = list.filter((x) => x.status === 200);
  rounds.push({ sec: Math.round((at - t0) / 1000), asked: batch.length, ok: ok.length, refused: list.filter((x) => x.status === 429).length, other: list.filter((x) => ![200, 429].includes(x.status)).map((x) => x.status + x.why), p50: pct(ok.map((x) => x.ms), .5), max: pct(ok.map((x) => x.ms), 1) });
  console.log(JSON.stringify(rounds.at(-1)));
  if (todo.length) await wait(rounds.length === 1 ? 10_000 : 14_000);
}
record("signin", { total: have.size, seconds: (Date.now() - t0) / 1000, rounds });
