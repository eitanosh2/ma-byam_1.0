import * as React from "react";
import { View } from "react-native";
import { Pressable } from "@/components/ui/pressable";
import { cn } from "@/lib/utils";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";

/** The primary button: full width, solid blue. */
export function PlateBtn({ trackAs, label, onPress, disabled, className }: { trackAs?: string; label: string; onPress?: () => void; disabled?: boolean; className?: string }) {
  return <Button trackFrom="buttons" variant="plate" disabled={disabled} trackAs={trackAs} onPress={onPress} className={cn("h-[52px] border border-primary", className)} label={label} labelClassName="font-display" />;
}

export function OutlineBtn({ trackAs, label, onPress, className }: { trackAs?: string; label: string; onPress?: () => void; className?: string }) {
  return (
    <Button trackFrom="buttons" variant="outline" trackAs={trackAs} onPress={onPress} className={cn("h-[52px] w-full border border-ink bg-card px-6", className)} label={label} />
  );
}

/** A quiet link. `html` accepts the strings dictionary's "<b>..</b>" form: the bold part is underlined in cyan. */
export function TextLink({ trackAs, text, html, onPress, className }: { trackAs?: string; text?: string; html?: string; onPress?: () => void; className?: string }) {
  const parts = html ? html.split(/<b>|<\/b>/) : [text || ""];
  return (
    <Pressable trackFrom="buttons" accessibilityRole="link" trackAs={trackAs} onPress={onPress} className={cn("px-0.5 py-1", className)}>
      <Text size={14} weight="600" className="text-center text-ink-soft">
        {parts.map((p, i) => (i % 2 === 1 && html
          ? <Text key={i} size={14} weight="700" className="text-ink underline" style={{ textDecorationColor: "#0077B6" }}>{p}</Text>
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
