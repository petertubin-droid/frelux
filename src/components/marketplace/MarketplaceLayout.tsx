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

  return (
    <div className="flex min-h-screen w-full flex-col">
      {/* No Navbar/Footer here: this layout renders inside the public Layout
          (see App.tsx route tree), which already provides the site chrome.
          Rendering them here duplicated the footer on every marketplace page. */}
      <main className="w-full flex-1 pt-16 pb-16 md:pb-0">
        {/* Marketplace sub-nav */}
        <div className="sticky top-16 z-30 border-b border-border/50 bg-white/80 backdrop-blur dark:border-white/5 dark:bg-background/80">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    to={item.to}
                    className={classNames(
                      "inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors",
                      isActive(item)
                        ? "border-brand-purple text-brand-purple"
                        : "border-transparent text-muted-foreground hover:text-card-foreground dark:text-muted-foreground dark:hover:text-muted-foreground/60",
                    )}
                  >
                    <Icon className="h-4 w-4" /> {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/marketplace/seller-dashboard/"
                className={classNames(
                  "hidden items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors sm:inline-flex",
                  location.pathname === "/marketplace/seller-dashboard"
                    ? "bg-primary/10 text-brand-purple"
                    : "text-muted-foreground hover:text-card-foreground dark:text-muted-foreground dark:hover:text-muted-foreground/60",
                )}
              >
                <LayoutDashboard className="h-4 w-4" /> {t("Dashboard")}
              </Link>
              <Link
                to={
                  kind === "shop"
                    ? "/marketplace/products/post/?kind=shop"
                    : "/marketplace/products/post/"
                }
                className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {kind === "shop"
                    ? t("Add your shop")
                    : kind === "material"
                      ? t("Sell materials")
                      : t("List goods or a shop")}
                </span>
                <span className="sm:hidden">{t("List")}</span>
              </Link>
            </div>
          </div>
        </div>

        <Outlet />
      </main>
    </div>
  );
}
