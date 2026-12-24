import { useState } from "react";
import { View } from "react-native";
import { S, useT } from "@/lib/app";
import { displayNameOf, bidiIsolate } from "@/lib/format";
import { deleteAccount, unblockUser } from "@/lib/safety";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";

/** The accounts I blocked, each with a way back. */
export function BlockedList() {
  const t = useT(); const list = [...S.blocked.values()];
  if (!list.length) return <Text size={13.5} className="text-ink-soft">{t.sfNoBlocked}</Text>;
  return (
    <View className="gap-2.5">
      {list.map(u => (
        <View key={u.id} className="flex-row items-center justify-between gap-3">
          <Text weight="700" numberOfLines={1} className="min-w-0 flex-1">{bidiIsolate(displayNameOf(u))}</Text>
          <Button trackFrom="AccountSafety" size="sm" variant="outline" label={t.sfUnblock} trackAs="unblock" onPress={() => unblockUser(u.id)} />
        </View>))}
    </View>
  );
}

/** Deleting the account: what goes, then typing the username, then the button. */
export function DeleteAccount() {
  const t = useT();
  const [open, setOpen] = useState(false); const [typed, setTyped] = useState(""); const [busy, setBusy] = useState(false);
  const username = String(S.userProfile?.username || "");
  if (!open) return <Button trackFrom="AccountSafety" variant="outline" size="sm" className="self-start border-destructive" labelClassName="text-destructive" label={t.dlTitle} trackAs="delete_account_open" onPress={() => setOpen(true)} />;
  const match = !!username && typed.trim().toLowerCase() === username.toLowerCase();
  return (
    <View className="gap-3">
      <Text size={14}>{t.dlBody}</Text>
      <Text size={13.5} weight="700">{t.dlType(bidiIsolate(username))}</Text>
      <Input value={typed} onChangeText={setTyped} autoCapitalize="none" autoCorrect={false} accessibilityLabel={t.dlType(username)} className="min-h-11" />
      <View className="flex-row gap-2">
        <Button trackFrom="AccountSafety" variant="destructive" className="flex-1" disabled={!match || busy} label={busy ? t.dlBusy : t.dlBtn} trackAs="delete_account_confirm"
          onPress={async () => { setBusy(true); if (!(await deleteAccount())) setBusy(false); }} />
        <Button trackFrom="AccountSafety" variant="outline" className="flex-1" disabled={busy} label={t.cancel} trackAs="delete_account_cancel" onPress={() => { setOpen(false); setTyped(""); }} />
      </View>
    </View>
  );
}
