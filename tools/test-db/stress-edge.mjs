// Many people doing the same thing at the same moment, and what happens at the sign-up limit. Test project only.
import { call, listen, newId, passwords, record, rest, rpc, service, sessions, signIn, summary, take, wait } from "./stress-lib.mjs";
const p = sessions(), out = {}, say = (k, v) => { out[k] = v; console.log(k, JSON.stringify(v)); }, codes = (l) => l.reduce((o, r) => ({ ...o, [r.status + (r.why ? " " + r.why : "")]: (o[r.status + (r.why ? " " + r.why : "")] || 0) + 1 }), {});
const by = Object.fromEntries(p.map((s) => [s.name, s])), g = [1, 2, 3, 4, 5, 6, 7].map((n) => by["test_" + String(n).padStart(3, "0")]);
const act = (await service("activities?select=id&is_published=eq.true&limit=1")).data[0].id;

// the same save pressed ten times at once
await rest("x", `favorites?user_id=eq.${g[0].id}&activity_id=eq.${act}`, { s: g[0], method: "DELETE" });
const saves = await Promise.all(Array.from({ length: 10 }, () => rest("save", "favorites", { s: g[0], method: "POST", body: { user_id: g[0].id, activity_id: act }, prefer: "return=minimal" })));
say("same save x10", { answers: codes(saves), rows: (await service(`favorites?select=id&user_id=eq.${g[0].id}&activity_id=eq.${act}`)).data.length });
// everyone saves the same activity
const hot = await Promise.all(p.map((s) => rest("hot", "user_actions?on_conflict=user_id,kind,ref", { s, method: "POST", body: { user_id: s.id, kind: "map", ref: "stress-hot" }, prefer: "resolution=ignore-duplicates,return=minimal" })));
say("200 marks at once", { answers: codes(hot), rows: (await service("user_actions?select=user_id&ref=eq.stress-hot")).data.length });
// the same message sent again because its answer was lost
const chat = [g[0].id, g[1].id].sort().join("_"), id = newId("stress-"), msg = { id, chat_id: chat, author: g[0].id, body: "x", activity_id: null };
say("same message x5", { answers: codes(await Promise.all(Array.from({ length: 5 }, () => rest("send", "chat_messages", { s: g[0], method: "POST", body: msg, prefer: "return=minimal" })))), rows: (await service(`chat_messages?select=id&id=eq.${id}`)).data.length });
// one crew, everyone writes at once; then the crew is read back in the same order by two people
const crew = "test-crew-01", ids = Array.from({ length: 140 }, () => newId("stress-"));
const wrote = await Promise.all(ids.map((i, n) => rest("send", "crew_messages", { s: g[n % 7], method: "POST", body: { id: i, crew_id: crew, event_id: null, author: g[n % 7].id, kind: "text", body: "עומס " + n, data: {} }, prefer: "return=minimal" })));
const [v1, v2] = (await Promise.all([rpc("crew_state", g[0]), rpc("crew_state", g[1])])).map((r) => r.data.crews.find((c) => c.id === crew).messages.map((m) => m.id));
say("140 messages at once in one crew", { answers: codes(wrote), allThere: ids.every((i) => v1.includes(i)), sameOrder: JSON.stringify(v1) === JSON.stringify(v2) });
// all vote at once, changing their minds
const ev = "test-event-1-1", votes = await Promise.all(g.flatMap((s) => ["no", "maybe", "yes"].map((rsvp) => rest("vote", "crew_answers?on_conflict=event_id,user_id", { s, method: "POST", body: { event_id: ev, crew_id: crew, user_id: s.id, rsvp, meet_rsvp: null, review: null, meet_version: 0 }, prefer: "resolution=merge-duplicates,return=minimal" }))));
say("7 people vote 3 times at once", { answers: codes(votes), rows: (await service(`crew_answers?select=user_id&event_id=eq.${ev}`)).data.length });
// long and odd text
const odd = async (body) => (await rest("odd", "chat_messages", { s: g[0], method: "POST", body: { ...msg, id: newId("stress-"), body }, prefer: "return=minimal" })).status;
say("odd messages", { chars1000: await odd("א".repeat(1000)), chars1001: await odd("א".repeat(1001)), emoji: await odd("👩‍👩‍👧‍👦🇮🇱".repeat(20)), html: await odd("<img src=x onerror=alert(1)>"), nul: await odd("a\u0000b") });
// one account sends as fast as it can
const flood = await Promise.all(Array.from({ length: 200 }, () => rest("flood", "chat_messages", { s: g[0], method: "POST", body: { ...msg, id: newId("stress-") }, prefer: "return=minimal" })));
say("200 messages from one account at once", codes(flood));
// 45 people sign up from one network at once; two of them want the same name
take();
const names = Array.from({ length: 44 }, (_, i) => `test_s${Date.now().toString(36).slice(-4)}${i}`); names.push(names[0]);
const ups = await Promise.all(names.map((username) => call("sign up", "/auth/v1/signup", { method: "POST", body: { email: `${username}@mahbaim.app`, password: "stress1234", data: { username, full_name: username } } })));
say("45 sign-ups at once", { answers: codes(ups), ms: summary().by["sign up"] });
await wait(1000);
say("rows for them", (await service("users?select=id&username=like.test_s*")).data.length);
const wrong = await Promise.all(Array.from({ length: 10 }, () => signIn("test_001", "wrong1234"))); say("10 wrong passwords", codes(wrong.map((w) => w.problem)));
record("edge", out); process.exit(0);
