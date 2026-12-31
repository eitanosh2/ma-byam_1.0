import { View } from "react-native";
import { useT } from "@/lib/app";
import { hasNoPrice } from "@/lib/format";
import { openUrl } from "@/lib/detail";
import { YAFIT_LINK } from "@/lib/tasks";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

/** How to reach a job or a volunteering place: what the listing itself gives, else the coordinator (once she agrees), else a plain "none". */
export function ContactBlock({ a }: { a: any }) {
  const t = useT();
  if (!hasNoPrice(a)) return null;
  const phone = String(a.contact_phone || "").trim(), mail = String(a.contact_email || "").trim();
  if (!phone && !mail && a.registration_url) return null; // the details button at the bottom is the way in
  return (
    <View className="gap-3 border-b border-border py-6">
      <Text display weight="700" size={19}>{t.ctHow}</Text>
      {a.contact_name ? <Text weight="600" size={15}>{a.contact_name}</Text> : null}
      {phone || mail ? (
        <View className="flex-row flex-wrap gap-2">
          {phone ? <Button trackFrom="ContactBlock" label={t.ctCall(`\u200e${phone}`)} trackAs="contact_call" onPress={() => openUrl("tel:" + phone.replace(/[^\d+*]/g, ""))} /> : null}
          {mail ? <Button trackFrom="ContactBlock" variant="outline" label={t.ctMail} trackAs="contact_mail" onPress={() => openUrl("mailto:" + mail)} /> : null}
        </View>)
        : YAFIT_LINK && a.activity_type === "volunteer" ? <Button trackFrom="ContactBlock" className="self-start" label={t.ctYafit} trackAs="contact_yafit" onPress={() => openUrl(YAFIT_LINK!)} />
        : <Text size={14} className="text-ink-soft">{t.ctNone}</Text>}
    </View>
  );
}
