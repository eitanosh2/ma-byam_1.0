import { useState } from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, back, doSignOut, notify, useT } from "@/lib/app";
import { sendContact } from "@/lib/tasks";
import { BackLink } from "@/screens/Rights";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { ScreenTitle } from "@/components/ui/headings";

const KINDS = ["bug", "question", "idea", "other"];

/** A message to the team. Accounts only: guests write nothing to the database. */
export default function Contact() {
  const t = useT();
  const [kind, setKind] = useState("bug"); const [body, setBody] = useState(""); const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false); const [short, setShort] = useState(false);
  const send = async () => {
    if (body.trim().length < 3) { setShort(true); return; }
    setBusy(true);
    if (await sendContact(kind, body.trim(), reply.trim())) back("settings"); else setBusy(false);
  };
  return (
    <View className="gap-5">
      <BackLink label={t.backBtn} />
      <ScreenTitle sub={t.cfSub}>{t.cfTitle}</ScreenTitle>
      {!S.currentUserId || S.isGuest ? (
        <View className="gap-3">
          <Text className="text-ink-soft">{t.cfGuest}</Text>
          <Button trackFrom="Contact" variant="plate" label={t.lrBtn} trackAs="contact_sign_in" onPress={() => doSignOut()} />
        </View>
      ) : (
        <View className="gap-4">
          <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
            {KINDS.map(k => (
              <Pressable trackFrom="Contact" key={k} accessibilityRole="radio" accessibilityState={{ checked: kind === k }} noTrack onPress={() => setKind(k)}
                className={"min-h-11 justify-center rounded-full border px-4 " + (kind === k ? "border-primary bg-primary" : "border-input bg-card")}>
                <Text weight="700" size={14} className={kind === k ? "text-primary-foreground" : undefined}>{t.cfKinds[k]}</Text>
              </Pressable>))}
          </View>
          <Input value={body} onChangeText={v => { setBody(v); setShort(false); }} multiline maxLength={1000} invalid={short} placeholder={t.cfBody} accessibilityLabel={t.cfBody}
            className="min-h-[140px] py-3" style={{ textAlignVertical: "top" }} />
          {short ? <Text accessibilityRole="alert" weight="600" size={13.5} className="text-destructive">{t.cfShort}</Text> : null}
          <Input value={reply} onChangeText={setReply} maxLength={100} placeholder={t.cfReply} accessibilityLabel={t.cfReply} />
          <Button trackFrom="Contact" variant="plate" label={t.cfSend} trackAs="contact_send" disabled={busy} onPress={send} />
        </View>)}
      <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
        <Text size={13} className="text-ink-soft">{t.cfHelpNote}</Text>
        <Pressable noTrack accessibilityRole="button" onPress={() => { S.helpOpen = true; notify(); }} hitSlop={8}><Text weight="700" size={13} className="text-primary underline">{t.helpTitle}</Text></Pressable>
      </View>
    </View>
  );
}
