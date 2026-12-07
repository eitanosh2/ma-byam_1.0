import { View, type ViewProps } from "react-native";
import { cn } from "@/lib/utils";
export const Card = ({ className, ...p }: ViewProps & { className?: string }) => <View className={cn("rounded-3xl border border-border bg-card", className)} {...p} />;
