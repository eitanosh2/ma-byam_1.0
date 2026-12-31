import { useEffect, useState } from "react";
import { View } from "react-native";
import { go, toast, useT } from "@/lib/app";
import { myRecoveryEmail, recoveryOn, removeRecoveryEmail } from "@/lib/recovery";
import { bidiIsolate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

/** My address for a forgotten password. Hidden while the server cannot send emails, unless there is an address to remove. */
export function RecoveryRow() {
  const t = useT(); const [mail, setMail] = useState<string | null | undefined>(undefined), [on, setOn] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => { let here = true; myRecoveryEmail().then(m => here && setMail(m)); recoveryOn().then(v => here && setOn(v)); return () => { here = false; }; }, []);
  if (mail === undefined || (!on && !mail)) return null;
  const remove = async () => { setBusy(true); if (await removeRecoveryEmail()) { setMail(null); toast(t.rcRemoved); } else toast(t.sfFailed); setBusy(false); };
  return (
    <View className="w-full gap-3 px-4 py-[15px]">
      <View className="gap-[3px]">
        <Text weight="700" size={15}>{t.rcTitle}</Text>
        <Text size={12.5} className="text-ink-faint">{t.rcSub}</Text>
        <Text size={14} weight="600">{mail ? bidiIsolate(mail) : t.rcNone}</Text>
      </View>
      <View className="flex-row gap-2">
        {on ? <Button trackFrom="RecoveryRow" size="sm" variant="outline" label={mail ? t.rcChange : t.rcAdd} trackAs="recovery_email" onPress={() => go("recovery")} /> : null}
        {mail ? <Button trackFrom="RecoveryRow" size="sm" variant="ghost" labelClassName="text-destructive" disabled={busy} label={t.rcRemove} trackAs="recovery_email_remove" onPress={remove} /> : null}
      </View>
    </View>
  );
}
