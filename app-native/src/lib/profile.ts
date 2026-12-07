// Profile / questionnaire data helpers (ported from legacy showProfile, saveProfileEdits, uploadProfileMedia, saveQuizProgress).
import { sb } from "./supabase";
import { S, L, notify, toast, showNotice, checkAchievements, awardAchievements, passwordProblem } from "./app";

export type ProfileState = {
  firstName: string; lastName: string; school: string; ageRange: string; grade: string | null; gradeLabel: string;
  area: string; activityTypes: string[]; interestTopics: string[]; displayName: string; isPrivate: boolean;
};

export async function loadProfileState(): Promise<ProfileState> {
  const { data: prefs } = await sb.from("user_preferences").select("*").eq("user_id", S.currentUserId!).maybeSingle();
  if (prefs) S.myPrefs = prefs;
  const p: any = prefs;
  const gradeMatch = L().gradeOptions.find((g: any) => g[0] === p?.grade);
  return {
    firstName: p?.first_name || "", lastName: p?.last_name || "", school: p?.school || "",
    ageRange: p?.age_range || "", grade: p?.grade || null, gradeLabel: gradeMatch ? gradeMatch[1] : (p?.grade || ""),
    area: p?.area || "", activityTypes: p?.activity_types || [], interestTopics: p?.interest_topics || [],
    displayName: S.userProfile?.display_name || "", isPrivate: S.userProfile?.is_private !== false
  };
}

// What Save compares against. Sorted arrays so reselecting chips in another order is not a change.
export function profileEditSnapshot(ps: ProfileState, password: string) {
  return JSON.stringify({
    firstName: ps.firstName.trim(), lastName: ps.lastName.trim(), ageRange: ps.ageRange || "", grade: ps.grade || "",
    school: (ps.school || "").trim(), area: ps.area || "", topics: [...ps.interestTopics].sort(),
    types: [...ps.activityTypes].sort(), displayName: (ps.displayName || "").trim(), isPrivate: !!ps.isPrivate, password
  });
}

const MEDIA_MAX_BYTES = 5 * 1024 * 1024;
/** Avatar and banner share one uploader: same public bucket, per-user folder (owner-only RLS). */
export type PickedImage = { uri: string; mimeType?: string | null; fileName?: string | null; fileSize?: number | null };
// Native difference from the web: expo-image-picker gives a uri, not a File, so the bytes are read into an ArrayBuffer.
export async function uploadProfileMedia(img: PickedImage | undefined, kind: "avatar" | "banner") {
  const t = L();
  if (!img || !S.currentUserId) return;
  const mime = img.mimeType || (/\.png$/i.test(img.uri) ? "image/png" : "image/jpeg");
  if (!mime.startsWith("image/")) { toast(t.mediaNotImage); return; }
  let body: ArrayBuffer;
  try { body = await (await fetch(img.uri)).arrayBuffer(); } catch { toast(t.mediaFailed); return; }
  if ((img.fileSize || 0) > MEDIA_MAX_BYTES || body.byteLength > MEDIA_MAX_BYTES) { showNotice({ title: t.mediaTooBigTitle, body: t.mediaTooBigBody }); return; }
  const fromName = (img.fileName || "").split(".").pop() || "";
  const ext = (fromName || mime.split("/")[1] || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${S.currentUserId}/${kind}.${ext}`;
  const column = kind === "banner" ? "banner_url" : "avatar_url";
  toast(t.mediaUploading);
  const { error } = await sb.storage.from("avatars").upload(path, body, { upsert: true, contentType: mime });
  if (error) { toast(t.mediaFailed); console.error(error); return; }
  const { data } = sb.storage.from("avatars").getPublicUrl(path);
  const url = data.publicUrl + "?t=" + Date.now();
  const { error: dbError } = await sb.from("users").update({ [column]: url }).eq("id", S.currentUserId);
  if (dbError) { toast(t.mediaFailed); console.error(dbError); return; }
  if (S.userProfile) S.userProfile[column] = url;
  notify(); toast(t.mediaSaved); checkAchievements();
}

export type SaveResult = { ok: true } | { ok: false; field?: "displayName" | "password"; msg: string };

export async function saveProfileEdits(ps: ProfileState, password: string, baseline: string): Promise<SaveResult> {
  const t = L();
  const before = JSON.parse(baseline);
  const after = JSON.parse(profileEditSnapshot(ps, password));
  // Which questionnaire answers this save changes (for the "changed" achievement).
  const prefsChanged = ["firstName", "lastName", "ageRange", "grade", "area", "topics", "types"]
    .some(k => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
  try {
    const newDisplayName = (ps.displayName || "").trim() || null;
    if (newDisplayName !== ((S.userProfile?.display_name || "").trim() || null)) {
      const { error } = await sb.from("users").update({ display_name: newDisplayName }).eq("id", S.currentUserId!);
      if (error) return { ok: false, field: "displayName", msg: t.errServerDown };
      S.userProfile.display_name = newDisplayName;
    }
    if (ps.isPrivate !== (S.userProfile?.is_private !== false)) {
      const { error } = await sb.from("users").update({ is_private: ps.isPrivate }).eq("id", S.currentUserId!);
      if (error) throw error;
      S.userProfile.is_private = ps.isPrivate;
    }
    if (password) {
      const problem = passwordProblem(password);
      if (problem) return { ok: false, field: "password", msg: problem };
      const { error } = await sb.auth.updateUser({ password });
      if (error) return { ok: false, field: "password", msg: t.errSignupFailed };
    }
    const fields = {
      first_name: ps.firstName || null, last_name: ps.lastName || null, age_range: ps.ageRange || null,
      grade: ps.grade || null, area: ps.area || null, school: (ps.school || "").trim().slice(0, 60) || null,
      activity_types: ps.activityTypes, interest_topics: ps.interestTopics
    };
    await sb.from("user_preferences").upsert({ user_id: S.currentUserId, ...fields });
    S.currentInterestTopics = ps.interestTopics;
    S.myPrefs = { ...(S.myPrefs || {}), ...fields };
    const firstFilled = S.myPrefs.completed_at ? Date.parse(S.myPrefs.completed_at) : NaN;
    if (prefsChanged && Date.now() - firstFilled >= 30 * 864e5) awardAchievements(["changed"]);
    checkAchievements(); notify();
    return { ok: true };
  } catch (err) {
    console.error(err);
    return { ok: false, msg: t.errServerDown };
  }
}

export type QuizState = {
  userId: string; step: number; firstName: string; lastName: string; school: string; ageRange: string | null;
  grade: string | null; gradeLabel: string; area: string | null; interestTopics: string[]; interestOther: string;
};
/** Questionnaire upsert. Deliberately does NOT send activity_types (it would wipe an answer given in the profile). */
export async function saveQuizProgress(q: QuizState) {
  await sb.from("user_preferences").upsert({
    user_id: q.userId, first_name: q.firstName || null, last_name: q.lastName || null,
    age_range: q.ageRange || null, grade: q.grade || null, area: q.area || null,
    school: q.school.trim().slice(0, 60) || null, interest_topics: q.interestTopics, interest_other: q.interestOther || null
  });
  S.currentInterestTopics = q.interestTopics;
  S.myPrefs = {
    ...(S.myPrefs || { completed_at: new Date().toISOString() }),
    first_name: q.firstName || null, last_name: q.lastName || null, age_range: q.ageRange || null,
    grade: q.grade || null, area: q.area || null, school: q.school.trim().slice(0, 60) || null, interest_topics: q.interestTopics
  };
  checkAchievements(); notify();
}
