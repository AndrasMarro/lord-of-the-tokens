import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { costOf } from "../../../shared/cost.js";
import { ecoOf } from "../eco";
import { translations, type Lang } from "../i18n";
import type { Lord } from "../lords";
import type { DailyRow, SeriesPoint } from "../series";
import { advise, type WizardInput } from "../playbook";
import { AccountSettings } from "./AccountSettings";
import { AppFooter, AppHeader } from "./AppChrome";
import { CoachAdvisorTab } from "./CoachAdvisorTab";
import { CoachModal } from "./CoachModal";
import { CostModal } from "./CostModal";
import { DayDetail } from "./DayDetail";
import { EcoModal } from "./EcoModal";
import { HourChart } from "./HourChart";
import { ImprintPage } from "./ImprintPage";
import { Landing } from "./Landing";
import { LeaderboardPage, type LeaderboardEntry } from "./LeaderboardPage";
import { LimitsCard } from "./LimitsCard";
import { LocalView } from "./LocalView";
import { LordsPanel } from "./LordsPanel";
import { MostUsed } from "./MostUsed";
import { OverviewHero } from "./OverviewHero";
import { PrivacyPage } from "./PrivacyPage";
import { ProfileModal } from "./ProfileModal";
import { PwaBar } from "./PwaBar";
import { StreakCard } from "./StreakCard";
import { SyncPanel } from "./SyncPanel";
import { TodayHours } from "./TodayHours";
import { Tour } from "./Tour";
import { Tutorial } from "./Tutorial";
import { UsageBreakdown } from "./UsageBreakdown";
import { UsageBarChart } from "./UsageChart";
import { YearCalendar } from "./YearCalendar";

const noop = () => {};
const TODAY = "2026-12-16";

const sampleRows: DailyRow[] = [
  { date: "2026-12-12", tool: "claude-code", model: "claude-opus-5-5", input_tokens: 200_000, output_tokens: 500_000, cache_tokens: 40_000_000 },
  { date: "2026-12-13", tool: "claude-code", model: "claude-opus-5-5", input_tokens: 150_000, output_tokens: 400_000, cache_tokens: 30_000_000 },
  { date: "2026-12-14", tool: "codex", model: "gpt-5-codex", input_tokens: 100_000, output_tokens: 200_000, cache_tokens: 2_000_000 },
  { date: "2026-12-15", tool: "antigravity", model: "gemini-4-neon", input_tokens: 80_000, output_tokens: 120_000, cache_tokens: 1_000_000 },
  { date: "2026-12-16", tool: "grok", model: "grok-4-6", input_tokens: 60_000, output_tokens: 90_000, cache_tokens: 500_000 },
];

const sampleSeries: SeriesPoint[] = [
  { date: "2026-12-14", tokens: 300_000 },
  { date: "2026-12-15", tokens: 200_000 },
  { date: "2026-12-16", tokens: 150_000 },
];

const sampleEntries: LeaderboardEntry[] = [
  {
    user_id: "u1",
    username: "alice",
    avatar_url: null,
    total_tokens: 1_500_000,
    input_tokens: 500_000,
    output_tokens: 1_000_000,
    cache_tokens: 50_000_000,
    tools: ["claude-code", "codex"],
    subscriptions: ["claude-max-20x", "chatgpt-pro"],
  },
];

const sampleLords: Lord[] = [
  { title: "tokens", user_id: "u1", username: "alice", total_tokens: 1_500_000, equipped: true },
  { title: "day", user_id: "u1", username: "alice", total_tokens: 150_000, equipped: false },
];

describe("component SSR smoke tests (DE & EN)", () => {
  for (const lang of ["de", "en"] as const satisfies readonly Lang[]) {
    it(`renders core pages and widgets without crashing in ${lang}`, () => {
      const t = translations[lang];

      const landing = renderToStaticMarkup(<Landing lang={lang} onLogin={noop} visibility="connections" onChangeVisibility={noop} />);
      expect(landing).toContain(t.signInWithGitHub);
      expect(landing).toContain(t.signupVisibilityTitle);
      expect(
        renderToStaticMarkup(
          <AppHeader
            lang={lang}
            theme="dark"
            route="overview"
            isAuthenticated
            displayName="alice"
            avatarUrl=""
            myTitles={sampleLords}
            onNavigate={noop}
            onToggleTheme={noop}
            onChangeLang={noop}
            onOpenTutorial={noop}
            onOpenSettings={noop}
            onOpenEco={noop}
            onLogout={noop}
          />,
        ),
      ).toContain("alice");
      expect(renderToStaticMarkup(<AppFooter lang={lang} />)).toContain(t.privacyLink);
      expect(
        renderToStaticMarkup(
          <OverviewHero
            lang={lang}
            demoMode={false}
            rangeLabel={t.timeframe30d}
            totalTokens={1_200_000}
            todayTokens={150_000}
            activeDays={5}
            totalDays={30}
            cost={costOf(sampleRows)}
            eco={ecoOf(sampleRows)}
            realtimeLive
            staleAt={null}
            lastSynced={new Date("2026-12-16T10:00:00Z")}
            lastUpload={null}
            newestDay={TODAY}
            queued={0}
            onOpenCost={noop}
            onOpenEco={noop}
          />,
        ),
      ).toContain("telemetry-hero");
      expect(renderToStaticMarkup(<LocalView lang={lang} theme="light" onLogin={noop} />)).toContain(t.local.title);
      expect(renderToStaticMarkup(<PrivacyPage lang={lang} />)).toContain(t.privacyTitle);
      expect(renderToStaticMarkup(<ImprintPage lang={lang} />)).toContain(t.imprint.title);
      expect(renderToStaticMarkup(<PwaBar lang={lang} />)).toBeTypeOf("string");

      expect(renderToStaticMarkup(<StreakCard series={sampleSeries} lang={lang} />)).toContain("3");
      expect(renderToStaticMarkup(<StreakCard series={[]} lang={lang} />)).toBeTypeOf("string");

      expect(renderToStaticMarkup(<UsageBarChart series={sampleSeries} lang={lang} theme="light" />)).toContain("<canvas");
      expect(renderToStaticMarkup(<UsageBarChart series={[]} lang={lang} theme="dark" />)).toBeTypeOf("string");
      expect(renderToStaticMarkup(<UsageBreakdown rows={sampleRows} lang={lang} />)).toContain("claude-opus-5-5");
      expect(renderToStaticMarkup(<UsageBreakdown rows={[]} lang={lang} />)).toBeTypeOf("string");

      expect(
        renderToStaticMarkup(
          <YearCalendar
            series={sampleSeries}
            today={TODAY}
            lang={lang}
            tools={[{ key: "claude-code", tokens: 700_000 }]}
            activeTool={null}
            onSelectTool={noop}
            onSelectDay={noop}
          />,
        ),
      ).toContain("<svg");

      expect(
        renderToStaticMarkup(
          <LimitsCard
            lang={lang}
            reading={{
              updatedAt: Date.parse("2026-12-16T10:00:00Z"),
              windows: [{ id: "primary", minutes: 300, usedPct: 42, resetsAt: Math.floor(Date.parse("2026-12-16T12:00:00Z") / 1000) }],
            }}
            now={Date.parse("2026-12-16T10:05:00Z")}
          />,
        ),
      ).toContain("42");

      expect(renderToStaticMarkup(<HourChart lang={lang} state={{ status: "loading" }} values={[]} />)).toContain(t.dayHoursLoading);
      expect(renderToStaticMarkup(<HourChart lang={lang} state={{ status: "ok", rows: [] }} values={Array(24).fill(0)} />)).toContain(t.dayHoursNone);
      const vals = Array(24).fill(0);
      vals[14] = 5000;
      expect(renderToStaticMarkup(<HourChart lang={lang} state={{ status: "ok", rows: [{ hour: 14, tokens: 5000 }] }} values={vals} />)).toContain("hour-chart");
    });

    it(`renders modals, Coach, and Leaderboard without crashing in ${lang}`, () => {
      const t = translations[lang];

      const coachHtml = renderToStaticMarkup(<CoachModal lang={lang} open rows={sampleRows} today={TODAY} onClose={noop} />);
      expect(coachHtml).toContain(t.coach.tabSave);
      expect(coachHtml).toContain(t.coach.tabTools);
      expect(coachHtml).toContain(t.coach.tabAdvisor);
      expect(renderToStaticMarkup(<CoachModal lang={lang} open rows={[]} today={TODAY} onClose={noop} />)).toContain(t.coach.title);

      expect(renderToStaticMarkup(<CostModal lang={lang} open rows={sampleRows} rangeName="30d" onClose={noop} />)).toContain(t.cost.title);
      expect(renderToStaticMarkup(<EcoModal lang={lang} open rows={sampleRows} rangeName="30d" onClose={noop} />)).toContain(t.eco.title);
      expect(renderToStaticMarkup(<DayDetail lang={lang} date="2026-12-12" rows={sampleRows} onClose={noop} />)).toContain("claude-opus-5-5");
      expect(renderToStaticMarkup(<Tour lang={lang} open os="mac" onChangeOs={noop} onStep={noop} onClose={noop} />)).toBeTypeOf("string");
      expect(
        renderToStaticMarkup(
          <AccountSettings
            lang={lang}
            open
            onClose={noop}
            displayName="alice"
            avatarUrl={null}
            visibility="public"
            savingVisibility={false}
            onChangeVisibility={noop}
            subscriptions={["claude-max-20x"]}
            savingSubscriptions={false}
            onChangeSubscriptions={noop}
            connections={{ state: "idle", count: null }}
            titles={sampleLords}
            exporting={false}
            exportFailed={false}
            onExport={noop}
            deleting={false}
            onDelete={noop}
          />,
        ),
      ).toContain("Claude Max 20×");

      expect(
        renderToStaticMarkup(
          <LordsPanel lang={lang} lords={sampleLords} currentUserId="u1" saving={false} onEquip={noop} />,
        ),
      ).toContain("alice");

      expect(
        renderToStaticMarkup(
          <MostUsed lang={lang} days={30} rangeName="30d" loadCommunity={async () => ({ tools: [], models: [] })} />,
        ),
      ).toContain(t.mostUsed.title);

      const lbHtml = renderToStaticMarkup(
        <LeaderboardPage
          lang={lang}
          entries={sampleEntries}
          lords={sampleLords}
          currentUserId="u1"
          days={30}
          loadCommunity={async () => ({ tools: [], models: [] })}
          onChangeDays={noop}
          tool={null}
          onChangeTool={noop}
          visibility="public"
          onOpenSettings={noop}
          onSelectProfile={noop}
          savingTitle={false}
          onEquip={noop}
          realtimeLive
          lastSynced={new Date("2026-12-16T10:00:00Z")}
        />,
      );
      expect(lbHtml).toContain("alice");
      expect(lbHtml).toContain("Claude Max 20×");

      expect(
        renderToStaticMarkup(
          <SyncPanel
            lang={lang}
            expanded
            onToggleExpanded={noop}
            tab="auto"
            onTabChange={noop}
            syncToken="tok-123"
            creatingToken={false}
            loginCommand="curl -fsSL https://example.test/setup.js | node - --token tok-123"
            os="mac"
            onChangeOs={noop}
            copied={false}
            importing={false}
            importStatus={null}
            onCreateToken={noop}
            onCopyCommand={noop}
            onFolderPicked={noop}
            onCsvPicked={noop}
            canRemember
            savedFolders={["projects"]}
            onPickRemembered={noop}
            onRefreshSaved={noop}
            onForgetFolders={noop}
          />,
        ),
      ).toContain("tok-123");

      expect(
        renderToStaticMarkup(
          <SyncPanel
            lang={lang}
            expanded
            onToggleExpanded={noop}
            tab="manual"
            onTabChange={noop}
            syncToken={null}
            creatingToken={false}
            loginCommand=""
            os="linux"
            onChangeOs={noop}
            copied={false}
            importing={false}
            importStatus="3 rows uploaded"
            onCreateToken={noop}
            onCopyCommand={noop}
            onFolderPicked={noop}
            onCsvPicked={noop}
            canRemember
            savedFolders={["projects"]}
            onPickRemembered={noop}
            onRefreshSaved={noop}
            onForgetFolders={noop}
          />,
        ),
      ).toContain("projects");

      expect(
        renderToStaticMarkup(
          <ProfileModal
            lang={lang}
            theme="dark"
            entry={sampleEntries[0]}
            titles={["tokens", "day"]}
            loadUsage={async () => sampleRows}
            onClose={noop}
          />,
        ),
      ).toContain("alice");

      expect(
        renderToStaticMarkup(
          <Tutorial
            lang={lang}
            open
            onClose={noop}
            os="mac"
            detectedOS="mac"
            onChangeOs={noop}
            importing={false}
            importStatus={null}
            onFolderPicked={noop}
            syncToken={null}
            creatingToken={false}
            onCreateToken={noop}
            loginCommand=""
            copied={false}
            onCopyCommand={noop}
            onStartTour={noop}
          />,
        ),
      ).toContain(t.tutorial.title);

      expect(
        renderToStaticMarkup(
          <TodayHours lang={lang} date={TODAY} loadHours={async () => []} tool={null} refreshKey={0} />,
        ),
      ).toContain(t.todayHoursTitle);

      const wizard: WizardInput = {
        task: "code-feature",
        privacy: "normal",
        urgency: "now",
        hardware: "cloud",
        quality: "balanced",
      };
      expect(
        renderToStaticMarkup(
          <CoachAdvisorTab
            c={t.coach}
            lang={lang}
            today={TODAY}
            wizard={wizard}
            setWizard={noop}
            advice={advise(wizard)}
            copied=""
            copy={noop}
          />,
        ),
      ).toContain(t.coach.advisor.lead);
    });
  }
});
