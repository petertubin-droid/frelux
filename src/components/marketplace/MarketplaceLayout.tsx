import { useEffect, useRef } from "react";
import { Outlet, Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Store,
  Briefcase,
  Plus,
  LayoutDashboard,
  Package,
  ShoppingBag,
} from "lucide-react";
import { classNames } from "@/lib/utils";
import { useLanguage } from "@/lib/i18n";
export default function MarketplaceLayout() {
  const { t } = useLanguage();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const tab = searchParams.get("tab");
  const kind = searchParams.get("kind");

  // A seller looking for the form that lists their goods and their shop should
  // not have to guess between "Post" and "Sell a Product".
  const navItems = [
    { to: "/marketplace", label: "All", icon: Store, exact: true },
    {
      to: "/marketplace?tab=products&kind=material",
      label: "Materials",
      icon: Package,
      kind: "material",
    },
    {
      to: "/marketplace?tab=products&kind=shop",
      label: "Shops",
      icon: ShoppingBag,
      kind: "shop",
    },
    { to: "/marketplace?tab=jobs", label: "Jobs", icon: Briefcase },
  ];

  // The query holds the state, so a tab is active only when both the path and
  // its own parameters match. It used to return false for every query link.
  function isActive(item: (typeof navItems)[number]) {
    if (location.pathname !== "/marketplace") return false;
    if (item.exact) return !tab && !kind;
    if (item.kind) return tab === "products" && kind === item.kind;
    return tab === "jobs";
  }

  // On a phone or tablet the tabs and the action buttons share one row. The
  // long "List goods or a shop" label used to push Jobs out of the scrolling
  // tab strip on "All" (it only peeked through as "Jo" beside the shorter
  // "Sell materials"). Below xl (the desktop app rail narrows the page) the actions now use short labels, Dashboard
  // becomes an icon, and below sm the tabs drop their icons, so all four tabs
  // fit (below sm the action is a + icon with its full name for screen
  // readers). If a very narrow screen still has to scroll, the active tab is
  // brought into view.
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>(
      '[aria-current="page"]',
    );
    if (active && typeof active.scrollIntoView === "function") {
      active.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }, [location.pathname, tab, kind]);

  const actionLabel =
    kind === "shop"
      ? t("Add your shop")
      : kind === "material"
        ? t("Sell materials")
        : t("List goods or a shop");
  const shortActionLabel =
    kind === "shop"
      ? t("Add shop")
      : kind === "material"
        ? t("Sell")
        : t("List");

  return (
    <div className="flex min-h-screen w-full flex-col">
      {/* No Navbar/Footer here: this layout renders inside the public Layout
          (see App.tsx route tree), which already provides the site chrome.
          Rendering them here duplicated the footer on every marketplace page. */}
      <main className="w-full flex-1 pt-16 pb-16 md:pb-0">
        {/* Marketplace sub-nav */}
        <div className="sticky top-16 z-30 border-b border-border/50 bg-white/80 backdrop-blur dark:border-white/5 dark:bg-background/80">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <nav
              ref={navRef}
              aria-label={t("Marketplace sections")}
              className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto sm:gap-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    aria-current={active ? "page" : undefined}
                    className={classNames(
                      "inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-2.5 py-3 text-sm sm:px-3 font-medium transition-colors",
                      active
                        ? "border-brand-purple text-brand-purple"
                        : "border-transparent text-muted-foreground hover:text-card-foreground dark:text-muted-foreground dark:hover:text-muted-foreground/60",
                    )}
                  >
                    <Icon
                      aria-hidden="true"
                      className="hidden h-4 w-4 sm:block"
                    />{" "}
                    {t(item.label)}
                  </Link>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/marketplace/seller-dashboard/"
                aria-label={t("Dashboard")}
                title={t("Dashboard")}
                className={classNames(
                  "hidden items-center gap-2 rounded-lg px-2.5 py-2 xl:px-3 text-sm font-medium transition-colors sm:inline-flex",
                  location.pathname === "/marketplace/seller-dashboard"
                    ? "bg-primary/10 text-brand-purple"
                    : "text-muted-foreground hover:text-card-foreground dark:text-muted-foreground dark:hover:text-muted-foreground/60",
                )}
              >
                <LayoutDashboard aria-hidden="true" className="h-4 w-4" />
                <span className="hidden xl:inline">{t("Dashboard")}</span>
              </Link>
              <Link
                to={
                  kind === "shop"
                    ? "/marketplace/products/post/?kind=shop"
                    : "/marketplace/products/post/"
                }
                aria-label={actionLabel}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-2.5 py-2 sm:px-3 xl:gap-2 xl:px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                <span className="hidden xl:inline">{actionLabel}</span>
                <span className="hidden sm:inline xl:hidden">
                  {shortActionLabel}
                </span>
              </Link>
            </div>
          </div>
        </div>

        <Outlet />
      </main>
    </div>
  );
}
