import * as React from "react";
import { Pressable, View } from "react-native";
import { cn } from "@/lib/utils";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";

/** The primary "plate" button: full-width cyan pill. */
export function PlateBtn({ label, onPress, disabled, className }: { label: string; onPress?: () => void; disabled?: boolean; className?: string }) {
  return <Button variant="plate" disabled={disabled} onPress={onPress} className={className} label={label} labelClassName="font-display" />;
}

export function OutlineBtn({ label, onPress, className }: { label: string; onPress?: () => void; className?: string }) {
  return (
    <Button variant="outline" onPress={onPress} className={cn("min-h-[54px] w-full border-[1.5px] border-input bg-card px-6", className)} label={label} />
  );
}

/** A quiet link. `html` accepts the strings dictionary's "<b>..</b>" form: the bold part is underlined in cyan. */
export function TextLink({ text, html, onPress, className }: { text?: string; html?: string; onPress?: () => void; className?: string }) {
  const parts = html ? html.split(/<b>|<\/b>/) : [text || ""];
  return (
    <Pressable accessibilityRole="link" onPress={onPress} className={cn("px-0.5 py-1", className)}>
      <Text size={14} weight="600" className="text-center text-ink-soft">
        {parts.map((p, i) => (i % 2 === 1 && html
          ? <Text key={i} size={14} weight="700" className="text-ink underline" style={{ textDecorationColor: "#0A93C2" }}>{p}</Text>
          : p))}
      </Text>
    </Pressable>
  );
}

/** The wordmark: מה בי״ם with a gold gershayim. */
export function Mark({ size = 64, className }: { size?: number; className?: string }) {
  return (
    <Text display weight="800" size={size} className={cn("text-center text-primary", className)} style={{ letterSpacing: -size * 0.05 }}>
      {"מה בי"}<Text display weight="800" size={size} className="text-gold">{"״"}</Text>{"ם"}
    </Text>
  );
}
