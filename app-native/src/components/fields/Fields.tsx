import { useState } from "react";
import { Modal, ScrollView, View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { S, useT } from "@/lib/app";
import { LANG_DIR } from "@/lib/strings";
import { Text } from "@/components/ui/text";
import { Input } from "@/components/ui/input";
import { Ic } from "@/components/profile/Ic";
import { EmojiTile } from "@/components/ui/emoji-tile";
import { useCol } from "@/lib/home";
import { Emoji, TOPIC_EMOJI, useEmojiPlay } from "@/components/ui/emoji";
import { cn } from "@/lib/utils";

/** Text field in the profile / questionnaire grammar: small label over a rounded field. */
export function TextField({ label, value, onChange, maxLength, placeholder, invalid, inputRef, className, secure, ltr, onSubmit }:
  { label?: string; value: string; onChange: (v: string) => void; maxLength?: number; placeholder?: string; invalid?: boolean; inputRef?: any; className?: string; secure?: boolean; ltr?: boolean; onSubmit?: () => void }) {
  return (
    <View className={cn("flex-1 gap-1.5", className)}>
      {label ? <Text size={12} weight="700" className="text-ink-soft">{label}</Text> : null}
      <Input ref={inputRef} value={value} onChangeText={onChange} maxLength={maxLength} placeholder={placeholder} invalid={invalid}
        secureTextEntry={secure} autoCapitalize="none" autoCorrect={false} onSubmitEditing={onSubmit}
        style={ltr ? { writingDirection: "ltr", textAlign: "left" } : undefined} accessibilityLabel={label || placeholder} />
    </View>
  );
}

/** Select: a field that opens a list of options (the native counterpart of the web select). */
export function SelectField({ trackAs, noTrack, label, options, value, onChange, className }:
  { trackAs?: string; noTrack?: boolean; label: string; options: string[]; value: string | null; onChange: (v: string) => void; className?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <View className={cn("flex-1 gap-1.5", className)}>
      <Text size={12} weight="700" className="text-ink-soft">{label}</Text>
      <Pressable trackFrom="Fields" accessibilityRole="button" accessibilityLabel={label} trackAs={trackAs || "select"} noTrack={noTrack} onPress={() => setOpen(true)}
        className="min-h-12 flex-row items-center justify-between rounded-2xl border border-input bg-card px-4">
        <Text className={value ? "" : "text-ink-faint"}>{value || t.selectPlaceholder}</Text>
        <Ic name="caretDown" tone="soft" size={16} />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable trackFrom="Fields" className="flex-1 justify-end bg-black/40" trackAs={(trackAs || "select") + "_backdrop"} noTrack={noTrack} onPress={() => setOpen(false)}>
          <View style={{ direction: LANG_DIR[S.lang], maxHeight: "70%" }} className="rounded-t-3xl bg-background pb-6">
            <View className="border-b border-border px-5 py-4"><Text display weight="700" size={17}>{label}</Text></View>
            <ScrollView>
              {[{ v: "", l: t.selectPlaceholder }, ...options.map(o => ({ v: o, l: o }))].map(o => (
                <Pressable trackFrom="Fields" key={o.v || "none"} trackAs={(trackAs || "select") + "_option"} noTrack={noTrack} onPress={() => { onChange(o.v); setOpen(false); }} className="flex-row items-center justify-between border-b border-border px-5 py-3.5">
                  <Text weight={o.v === (value || "") ? "700" : "400"} className={o.v ? "" : "text-ink-faint"}>{o.l}</Text>
                  {o.v === (value || "") && o.v ? <Ic name="check" tone="accent" /> : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

function ChipButton({ trackAs, noTrack, opt, on, pic, onToggle }: { trackAs?: string; noTrack?: boolean; opt: string; on: boolean; pic: any; onToggle: (v: string) => void }) {
  const { play, bump } = useEmojiPlay();
  const pal = useCol();
  if (pic) return <EmojiTile grid pic={pic} label={opt} on={on} trackAs={trackAs || "chip"} noTrack={noTrack} onPress={() => onToggle(opt)} ink={on ? pal.accent : pal.line} bg={on ? pal.accent : pal.card} fg={on ? pal["accent-ink"] : pal.ink} />;
  return (
    <Pressable trackFrom="Fields" accessibilityRole="button" accessibilityState={{ selected: on }} trackAs={trackAs || "chip"} noTrack={noTrack} onPress={() => { bump(); onToggle(opt); }} onHoverIn={bump}
      className={cn("flex-row items-center gap-2 border pe-4 active:opacity-90", on ? "border-primary bg-primary" : "border-border bg-card")}
      style={{ paddingStart: pic ? 7 : 16, height: 40, borderRadius: 12, overflow: "hidden" }}>
      {pic ? <Emoji name={pic} size={30} play={play} /> : null}
      {on && !pic ? <Ic name="check" tone="onAccent" size={15} strokeWidth={2.4} /> : null}
      <Text size={14} weight="600" className={on ? "text-primary-foreground" : ""}>{opt}</Text>
    </Pressable>
  );
}

/** Choice chips. With `topics` the options are the questionnaire topics and each wears its picture (by position). */
export function Chips({ trackAs, noTrack, options, selected, onToggle, topics }: { trackAs?: string; noTrack?: boolean; options: string[]; selected: string[]; onToggle: (v: string) => void; topics?: boolean }) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((opt, i) => <ChipButton trackAs={trackAs} noTrack={noTrack} key={opt} opt={opt} on={selected.includes(opt)} pic={topics ? TOPIC_EMOJI[i] : null} onToggle={onToggle} />)}
    </View>
  );
}

/** Topics the user typed themselves: dashed outline and an x. */
export function CustomChips({ trackAs, presetOptions, selected, onRemove }: { trackAs?: string; presetOptions: string[]; selected: string[]; onRemove: (v: string) => void }) {
  const custom = selected.filter(v => !presetOptions.includes(v));
  if (!custom.length) return null;
  return (
    <View className="flex-row flex-wrap gap-2">
      {custom.map(v => (
        <Pressable trackFrom="Fields" key={v} accessibilityRole="button" trackAs={(trackAs || "tag") + "_remove"} onPress={() => onRemove(v)} style={{ borderStyle: "dashed" }}
          className="min-h-10 flex-row items-center gap-1.5 rounded-full border border-primary bg-accent px-3.5 py-2">
          <Text size={14} weight="600">{v}</Text><Ic name="x" tone="soft" size={14} />
        </Pressable>
      ))}
    </View>
  );
}

/** "Add your own topic": input with a plus button. */
export function AddTopic({ trackAs, topics, onAdd, label }: { trackAs?: string; topics: string[]; onAdd: (v: string) => void; label?: string }) {
  const t = useT();
  const [v, setV] = useState("");
  const val = v.trim();
  const can = !!val && !topics.includes(val);
  const add = () => { if (!can) return; onAdd(val); setV(""); };
  return (
    <View className="gap-1.5">
      {label ? <Text size={12} weight="700" className="text-ink-soft">{label}</Text> : null}
      <View className="flex-row items-center gap-2">
        <Input className="flex-1" value={v} onChangeText={setV} placeholder={t.addCustomTopicPlaceholder} accessibilityLabel={t.addTopicLabel} onSubmitEditing={add} returnKeyType="done" />
        <Pressable trackFrom="Fields" accessibilityRole="button" accessibilityLabel={t.addBtn} disabled={!can} trackAs={(trackAs || "tag") + "_add"} onPress={add}
          className={cn("size-12 items-center justify-center rounded-2xl bg-primary", !can && "opacity-40")}><Ic name="plus" tone="onAccent" /></Pressable>
      </View>
    </View>
  );
}
