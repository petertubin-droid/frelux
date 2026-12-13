import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Loader2 } from "lucide-react";
import _Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { fetchColorCombinations, fetchColorCategories } from "@/lib/queries";
import type { DbColorCombination, DbColorCategory } from "@/types/database";
import { useLanguage } from "@/lib/i18n";

export default function ColorPreview() {
  const { t } = useLanguage();
  const [combinations, setCombinations] = useState<DbColorCombination[]>([]);
  const [categories, setCategories] = useState<DbColorCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const mountedRef = useRef(true);
  useEffect(() => {
    async function load() {
      const [combRes, catRes] = await Promise.all([
        fetchColorCombinations(),
        fetchColorCategories(),
      ]);
      setCombinations(combRes.data.slice(0, 3));
      setCategories(catRes.data);
      setLoading(false);
    }
    load();

    return () => {
      mountedRef.current = false;
    };
  }, []);

  function catName(id: string): string {
    return categories.find((c) => c.id === id)?.name ?? "";
  }

  return (
    <section
      data-tour="colors"
      className="relative bg-card py-24 sm:py-28 dark:bg-background"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <SectionHeading
            label="Color ideas"
            title={t("Find colors that fit your space")}
            subtitle="Browse curated palettes for every room and style, from calm neutrals to bold statements."
          />
          <Link to="/colors/" className="btn-outline shrink-0">
            {t("View all colors")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {loading && (
            <div className="col-span-full flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground dark:text-muted-foreground">
              <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />{" "}
              Loading color palettes…
            </div>
          )}
          {!loading && combinations.length === 0 && (
            <div className="col-span-full py-16 text-center text-sm text-muted-foreground dark:text-muted-foreground">
              {t("No color combinations published yet.")}
            </div>
          )}
          {combinations.map((c) => (
            <Link
              key={c.id}
              to={`/colors/${c.slug}/`}
              className="card-hover group overflow-hidden rounded-2xl border border-border/60 bg-card dark:border-white/5 dark:bg-card"
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                <img
                  src={c.image_url}
                  alt={c.title}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  loading="lazy" decoding="async" />
                <div className="absolute bottom-0 left-0 right-0 flex gap-1 bg-white/90 p-3 backdrop-blur-md">
                  {[
                    c.main_color_code,
                    c.secondary_color_code,
                    c.accent_color_code,
                  ].map((hex) => (
                    <div
                      key={hex}
                      className="h-8 flex-1 rounded-lg ring-1 ring-black/5"
                      style={{ background: hex }}
                      title={hex}
                    />
                  ))}
                </div>
              </div>
              <div className="p-6">
                {(c.category_ids ?? []).length > 0 && (
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-purple">
                    {catName(c.category_ids[0])}
                  </p>
                )}
                <h3 className="mt-1.5 font-display text-lg font-bold text-foreground dark:text-primary-foreground transition-colors group-hover:text-brand-purple dark:group-hover:text-brand-purple-lighter">
                  {c.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground dark:text-muted-foreground line-clamp-2">
                  {c.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
