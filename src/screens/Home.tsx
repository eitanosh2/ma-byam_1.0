import { useState } from "react";
import { S, useT, go, toast, logUserEvent, recommendedActivities, weekActivities, newestActivities, pfActivities,
  categoryOrder, POSTS_MAX } from "@/lib/app";
import { displayNameOf, CATEGORY_COLOR, activityTimestamp } from "@/lib/format";
import { Icon } from "@/components/shared/Svg";
import { UserAvatar } from "@/components/shared/UserAvatar";
import { SearchBar } from "@/components/home/SearchBar";
import { Chip, ChipRow } from "@/components/home/Chip";
import { FilterButton, PfTags, MapButton } from "@/components/home/PfBar";
import { DataNotice } from "@/components/home/DataNotice";
import { PostCarousel } from "@/components/home/PostCarousel";
import { LocPrompt } from "@/components/FilterSheet";
import { FavRow } from "@/components/activity/FavRow";
import { fs } from "@/lib/home";

let homeCategory: string | null = null; // survives leaving Home, like the legacy homeState

function Section({ title, mode, children }: { title: string; mode: "all" | "week" | "new"; children: React.ReactNode }) {
  const t = useT();
  const rtl = document.documentElement.dir === "rtl";
  return (
    <section className="flex w-full flex-col gap-[7px]">
      <div className="flex w-full items-center justify-between gap-3">
        <h2 className="display m-0" style={fs(17)}>{title}</h2>
        <button type="button" onClick={() => go("archive", { mode })} style={fs(13)}
          className="-m-1.5 flex flex-none items-center gap-1 rounded-full p-1.5 px-2 font-display font-bold text-ink-soft hover:bg-accent hover:text-primary">
          {t.seeAll}<Icon name={rtl ? "chevronBack" : "chevron"} className="size-[15px]" />
        </button>
      </div>
      {children}
    </section>
  );
}

export default function Home() {
  const t = useT();
  const [q, setQ] = useState("");
  const [, bump] = useState(0);
  const guest = S.isGuest;
  const name = guest ? t.guestName : displayNameOf(S.userProfile);
  const noData = S.activitiesStatus !== "ready";

  const onSearch = (v: string) => {
    const s = v.trim();
    setQ(v);
    if (s) { logUserEvent("search"); setQ(""); go("archive", { mode: "all", q: s }); }
  };

  const list = noData ? [] : pfActivities().filter(a => !homeCategory || a.category === homeCategory)
    .sort((a, b) => activityTimestamp(a) - activityTimestamp(b));
  const pickCategory = (c: string | null) => {
    homeCategory = homeCategory === c ? null : c;
    if (homeCategory) logUserEvent("filter");
    bump(x => x + 1);
  };

  return (
    <div className="flex flex-col gap-3.5">
      <header className="flex w-full items-center justify-between gap-3">
        <button type="button" onClick={() => go(guest ? "settings" : "profile")}
          className="-m-1 flex items-center gap-[11px] rounded-full p-1 text-start transition-opacity hover:opacity-70 active:scale-[0.98]">
          <UserAvatar u={guest ? { username: name } : S.userProfile} force size={42} className="rounded-[14px] border-[1.5px] border-input bg-secondary" />
          <span className="flex min-w-0 flex-col gap-px">
            <span style={fs(12)} className="font-semibold text-ink-faint">{t.homeHi}</span>
            <span style={fs(16)} className="max-w-[15ch] truncate font-display font-bold tracking-[-0.02em] text-ink">{name}</span>
          </span>
        </button>
        {!guest && (
          <button type="button" aria-label={t.messagesLabel} onClick={() => toast(t.messagesSoon)}
            className="relative grid size-11 flex-none place-items-center rounded-[14px] border-[1.5px] bg-card text-ink hover:border-ink-faint hover:bg-secondary">
            <Icon name="bell" />
          </button>
        )}
      </header>

      <h1 className="display display-lg m-0 mt-1">{guest ? t.homeHeadlineGuest : t.homeHeadline}</h1>

      <div className="flex items-stretch gap-2.5">
        <SearchBar value={q} onChange={onSearch} placeholder={t.searchPlaceholder} label="Search" />
        <FilterButton />
      </div>
      <MapButton />
      <PfTags />
      <LocPrompt />

      {noData ? <div className="mt-[26px]"><DataNotice /></div> : (
        <>
          <Section title={t.recommendedSectionTitle} mode="all"><PostCarousel list={recommendedActivities().slice(0, POSTS_MAX)} /></Section>
          <Section title={t.weekSectionTitle} mode="week"><PostCarousel list={weekActivities().slice(0, POSTS_MAX)} /></Section>
          <Section title={t.newSectionTitle} mode="new"><PostCarousel list={newestActivities().slice(0, POSTS_MAX)} /></Section>
          <section className="flex w-full flex-col gap-3">
            <ChipRow label="Filter by category">
              <Chip on={homeCategory === null} label={t.chipAll} onClick={() => pickCategory(null)} />
              {categoryOrder().map(c => <Chip key={c} on={homeCategory === c} label={t.categories[c] || c} color={CATEGORY_COLOR[c]} onClick={() => pickCategory(c)} />)}
            </ChipRow>
            <div className="flex w-full flex-col gap-2.5">
              {list.length ? list.map(a => <FavRow key={a.id} a={a} />) : <p style={fs(13.5)} className="m-0 px-0.5 py-5 text-ink-faint">{t.emptyStateMsg}</p>}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
