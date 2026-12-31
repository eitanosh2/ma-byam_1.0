// What there is something of right now, so an empty category or type is not offered.
import { S } from "./app";
import { detailKind, hasCoords, haversineKm } from "./format";

/** Those of `all` that some listing has. One already chosen stays, so it can be taken off. While nothing is loaded, all of them. */
const present = (all: string[], of: (a: any) => string, chosen: string[]) => {
  if (!S.activities.length) return all;
  const there = new Set(S.activities.map(of));
  return all.filter(k => there.has(k) || chosen.includes(k));
};
export const presentCategories = (all: string[]) => present(all, a => a.category, S.pf.cats);
export const presentKinds = (all: string[]) => present(all, detailKind, S.pf.kinds);

/** Jobs and volunteering have one filter, "near me". The ones close by first; those without an exact place after them, not hidden. */
export const ONLY_NEAR = new Set(["jobs", "volunteer"]);
export function nearList(list: any[]) {
  const o = S.userLoc;
  if (S.pf.radius == null || !o) return list;
  const km = (a: any) => haversineKm(o.lat, o.lng, a.lat, a.lng);
  return [...list.filter(hasCoords).sort((a, b) => km(a) - km(b)), ...list.filter(a => !hasCoords(a))];
}
