import { S, useT, goRoot, type Screen } from "@/lib/app";
import { NAV_ICONS } from "@/art/navIcons";
import { cn } from "@/lib/utils";

// Context-dependent: guests get home + settings; accounts get home/favorites/social/profile.
// Settings is reached from the Profile header cog for accounts, and while it is open the nav marks Profile.
export default function BottomNav() {
  const t = useT();
  const guest = S.isGuest;
  const cur: Screen | "profile" = S.screen === "settings" && !guest ? "profile" : S.screen;
  const tabs: { id: Screen; key: string; label: string; show: boolean }[] = [
    { id: "home", key: "navHome", label: t.homeTab, show: true },
    { id: "favorites", key: "navFavorites", label: t.favoritesBtn, show: !guest },
    { id: "social", key: "navSocial", label: t.socialTab, show: !guest },
    { id: "profile", key: "navProfile", label: t.profileBtn, show: !guest },
    { id: "settings", key: "navSettings", label: t.settingsBtn, show: guest },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-[60] flex justify-center border-t bg-background/90 px-3.5 pt-2 backdrop-blur-xl"
      style={{ paddingBottom: "calc(8px + env(safe-area-inset-bottom))" }}>
      <div className="flex w-full max-w-[430px] justify-around gap-0.5">
        {tabs.filter(x => x.show).map(x => {
          const on = cur === x.id;
          return (
            <button key={x.id} type="button" aria-current={on} onClick={() => goRoot(x.id)}
              className={cn("relative flex flex-1 flex-col items-center gap-1 rounded-2xl px-1 pb-1.5 pt-2 transition-colors",
                on ? "text-primary" : "text-ink-faint hover:text-ink-soft")}>
              <svg width="25" height="25" viewBox="0 0 24 24" className="fill-none stroke-current" strokeWidth={on ? 2.5 : 1.9}
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: NAV_ICONS[x.key] }} />
              <span className="sr-only">{x.label}</span>
              <span className={cn("absolute bottom-0 h-[3px] w-[22px] rounded-full bg-primary transition-transform", on ? "scale-x-100" : "scale-x-0")} />
            </button>
          );
        })}
      </div>
    </nav>
  );
}
