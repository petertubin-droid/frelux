import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Gem } from "lucide-react";
import {
  ACHIEVEMENTS,
  getAchievements,
  subscribeAchievements,
  type UnlockedAchievement,
  type UsageStats,
} from "@/lib/achievements";
import { useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import { classNames } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n";

export default function Achievements() {
  const { t } = useLanguage();
  const [unlocked, setUnlocked] = useState<UnlockedAchievement[]>([]);
  const [stats, setStats] = useState<UsageStats | null>(null);

  useBreadcrumbJsonLd([{ name: "Achievements", path: "/achievements" }]);
  useSeo({
    title: "Achievements & Rewards",
    description:
      "Track your FRELUX milestones and unlock badges as you use the platform.",
    canonicalPath: "/achievements",
    noIndex: true,
  });

  useEffect(() => {
    const load = () => {
      const data = getAchievements();
      setUnlocked(data.unlocked);
      setStats(data.stats);
    };
    load();
    // The layout records today's visit (and may unlock a streak badge) in an
    // effect that can run after this one; re-read when that write happens.
    return subscribeAchievements(load);
  }, []);

  // Only count badges that still exist: a badge retired from ACHIEVEMENTS
  // may remain in a long-time visitor's saved list.
  const knownIds = new Set(ACHIEVEMENTS.map((a) => a.id));
  const unlockedIds = new Set(
    unlocked.map((a) => a.id).filter((id) => knownIds.has(id)),
  );
  const totalUnlocked = unlockedIds.size;
  const totalAchievements = ACHIEVEMENTS.length;
  const progress = Math.round((totalUnlocked / totalAchievements) * 100);

  const categories = [
    { id: "calculations", label: "Calculations", color: "text-brand-purple" },
    { id: "colors", label: "Colors", color: "text-pink-500" },
    { id: "projects", label: "Projects", color: "text-blue-500" },
    { id: "social", label: "Social", color: "text-emerald-500" },
    { id: "streak", label: "Streaks", color: "text-amber-500" },
  ];

  return (
    <>
      <PageHeader
        backTo="/"
        backLabel={t("Back to home")}
        eyebrow={t("Milestones")}
        title={t("Achievements")}
        subtitle={t(
          "Unlock badges as you use FRELUX. Track your progress and milestones.",
        )}
        actions={
          <Link
            to="/rewards/"
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Gem aria-hidden="true" className="h-4 w-4" />
            {t("View FRELUX Rewards")}
          </Link>
        }
      />

      <Container className="max-w-4xl pb-12 pt-8">
        {/* Progress overview */}
        <div className="mb-8 rounded-2xl border border-border bg-card p-6 dark:border-white/5 dark:bg-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-medium text-muted-foreground dark:text-muted-foreground">
                {t("Total Progress")}
              </p>
              <p className="text-2xl font-bold text-foreground dark:text-primary-foreground">
                {totalUnlocked} / {totalAchievements} unlocked
              </p>
            </div>
            <div className="text-3xl font-bold text-brand-purple dark:text-brand-purple-lighter">
              {progress}%
            </div>
          </div>
          <div
            role="progressbar"
            aria-label={t("Achievements unlocked")}
            aria-valuemin={0}
            aria-valuemax={totalAchievements}
            aria-valuenow={totalUnlocked}
            aria-valuetext={`${totalUnlocked} / ${totalAchievements}`}
            className="h-3 overflow-hidden rounded-full bg-muted dark:bg-white/5"
          >
            <div
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-primary to-primary-light transition-transform duration-500"
              style={{ transform: `scaleX(${progress / 100})` }}
            />
          </div>
        </div>

        {/* Stats grid */}
        {stats && (
          <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Calculations" value={stats.totalCalculations} />
            <StatCard label="Colors Viewed" value={stats.colorsViewed} />
            <StatCard label="Projects Saved" value={stats.projectsSaved} />
            <StatCard label="Visit Streak" value={stats.visitStreak} />
          </div>
        )}

        {/* Achievement badges by category */}
        {categories.map((cat) => {
          const catAchievements = ACHIEVEMENTS.filter(
            (a) => a.category === cat.id,
          );
          if (catAchievements.length === 0) return null;
          return (
            <div key={cat.id} className="mb-8">
              <h2 className={classNames("mb-4 text-lg font-bold", cat.color)}>
                {cat.label}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {catAchievements.map((ach) => {
                  const isUnlocked = unlockedIds.has(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={classNames(
                        "flex items-center gap-3 rounded-xl border p-4 transition-all",
                        isUnlocked
                          ? "border-amber-200 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10"
                          : "border-border bg-muted/50 opacity-60 dark:border-white/5 dark:bg-background",
                      )}
                    >
                      <span aria-hidden="true" className="text-2xl">
                        {isUnlocked ? ach.icon : "🔒"}
                      </span>
                      <span className="sr-only">
                        {isUnlocked ? t("Unlocked") : t("Locked")}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={classNames(
                            "text-sm font-bold",
                            isUnlocked
                              ? "text-foreground dark:text-primary-foreground"
                              : "text-muted-foreground dark:text-muted-foreground",
                          )}
                        >
                          {ach.title}
                        </p>
                        <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                          {ach.description}
                        </p>
                      </div>
                      {isUnlocked && (
                        <span className="rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-primary-foreground">
                          {t("DONE")}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </Container>
    </>
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 text-center dark:border-white/5 dark:bg-card">
      <p className="text-2xl font-bold text-foreground dark:text-primary-foreground">
        {value}
      </p>
      <p className="text-xs text-muted-foreground dark:text-muted-foreground">
        {label}
      </p>
    </div>
  );
}
