import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  Loader2,
  Check,
  Wallet,
  Calendar,
  Plus,
  ShieldCheck,
  MessageSquare,
  Send,
} from "lucide-react";
import {
  fetchOrder,
  fetchMilestones,
  updateMilestone,
  approveMilestone,
  updateOrderStatus,
  submitOrderReview,
  createMilestone,
  type OrderStatus,
} from "@/lib/marketplace";
import WorkerSafetyNotice from "@/components/pro-connect/WorkerSafetyNotice";
import ClientIdentityCard from "@/components/escrow/ClientIdentityCard";
import MilestoneSafetyActions from "@/components/escrow/MilestoneSafetyActions";
import {
  approveAndReleaseMilestone,
  fetchOrderPayments,
  fundOrderWithEscrow,
  summariseOrderPayments,
} from "@/lib/marketplace/escrow-bridge";
import { useAuth } from "@/lib/auth";
import type {
  DbMarketplaceOrder,
  DbMarketplaceMilestone,
} from "@/types/marketplace";
import { ORDER_STATUS_LABELS, PROJECT_TYPE_LABELS } from "@/types/marketplace";
import OrderDisputePanel from "@/components/marketplace/OrderDisputePanel";
import {
  loadOrderDispute,
  withinDisputeWindow,
  type OrderDispute,
} from "@/lib/marketplace-disputes";
import { classNames } from "@/lib/utils";
import { useSeo } from "@/lib/seo";
import { Button } from "@/components/ui/shadcn/button";
import { formatByCode } from "@/lib/international/currency-format";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";

/**
 * The happy path, per side. The professional starts work and submits it; the
 * client accepts it. The database trigger rejects anything else, so the button
 * only ever offers a move the person pressing it is allowed to make.
 */
const PRO_FLOW: OrderStatus[] = [
  "pending_start",
  "in_progress",
  "client_review",
];
const CLIENT_FLOW: OrderStatus[] = ["client_review", "completed"];
const STATUS_COLORS: Record<string, string> = {
  pending_start:
    "bg-muted text-muted-foreground dark:bg-white/5 dark:text-muted-foreground",
  in_progress:
    "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
  client_review:
    "bg-blue-50 text-blue-600 dark:bg-blue-500/10 dark:text-blue-400",
  completed:
    "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400",
  disputed: "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400",
  cancelled: "bg-muted text-muted-foreground",
};

export default function OrderDetail() {
  const { t } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  useSeo({
    description: "FRELUX marketplace",
    title: "Order Details, FRELUX Marketplace",
    canonicalPath: `/marketplace/orders/${id}`,
  });

  const [order, setOrder] = useState<DbMarketplaceOrder | null>(null);
  const [milestones, setMilestones] = useState<DbMarketplaceMilestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [showMilestoneForm, setShowMilestoneForm] = useState(false);
  const [newMilestoneTitle, setNewMilestoneTitle] = useState("");
  const [newMilestoneAmount, setNewMilestoneAmount] = useState("");
  const [escrowBusy, setEscrowBusy] = useState(false);
  const [payments, setPayments] = useState<Record<string, unknown>[]>([]);
  const [escrowError, setEscrowError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dispute, setDispute] = useState<OrderDispute | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [milestoneError, setMilestoneError] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  // Money moves on these taps. React state only disables the button after a
  // re-render, so a fast second tap used to send a second release or start a
  // second checkout; a ref stops it at once.
  const moneyInFlight = useRef(false);

  const userId = user?.id;
  const load = useCallback(async () => {
    // Nothing to read for a signed-out visitor; the page asks them to sign in.
    if (!id || !userId) return;
    setLoading(true);
    setLoadFailed(false);
    try {
      const [o, m] = await Promise.all([fetchOrder(id), fetchMilestones(id)]);
      setOrder(o);
      setMilestones(m);
      // The settlement trail is written by the escrow engine, not by this
      // page, so a failure to read it must not hide the order itself.
      try {
        setPayments(
          (await fetchOrderPayments(id)) as Record<string, unknown>[],
        );
      } catch {
        setPayments([]);
      }
      // Same reasoning for the dispute record: if it cannot be read the order
      // still has to render, it just cannot show the complaint.
      try {
        setDispute(await loadOrderDispute(id));
      } catch {
        setDispute(null);
      }
    } catch {
      // Sending the member to /marketplace without a word looked like the
      // order had vanished. Say it could not be opened and offer a retry.
      setOrder(null);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id, userId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) {
    return (
      <div className="mx-auto max-w-md py-20 text-center text-sm text-muted-foreground">
        <p>{t("Sign in to see this order.")}</p>
        <Link
          to={`/login?redirect=/marketplace/orders/${id ?? ""}`}
          className="mt-3 inline-block font-semibold text-brand-purple underline"
        >
          {t("Sign in")}
        </Link>
      </div>
    );
  }

  const paymentSummary = summariseOrderPayments(payments);
  const isClient = order?.client_id === user.id;
  // Only the professional's own account acts as the professional. Anyone
  // else who can read the order (an admin, say) used to be treated as the
  // professional and offered "Start work", milestones and the pro review.
  const isPro =
    !isClient &&
    Boolean(order?.pro_profile?.user_id) &&
    order?.pro_profile?.user_id === user.id;
  const isParticipant = isClient || isPro;
  // The next move this side is allowed to make, if any. A pending_start order is
  // the professional's to start; a submitted one is the client's to accept.
  const nextStatus = (() => {
    if (!order || !isParticipant) return undefined;
    const flow = isClient ? CLIENT_FLOW : PRO_FLOW;
    const at = flow.indexOf(order.status as OrderStatus);
    return at === -1 ? undefined : flow[at + 1];
  })();
  const NEXT_ACTION_LABEL: Record<string, string> = {
    in_progress: isClient ? "Send back for rework" : "Start work",
    client_review: "Submit finished work",
    completed: "Accept work",
  };
  const canAdvance = Boolean(nextStatus);

  async function handleAdvanceStatus() {
    if (!order || !nextStatus) return;

    setSubmitting(true);
    setActionError(null);
    try {
      await updateOrderStatus(order.id, nextStatus);
      load();
    } catch {
      // This used to fail silently: pressing "advance" on a move the order does
      // not allow looked like a dead button.
      setActionError(
        t(
          "That change was not accepted. Refresh the order to see its current state, then try again.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApproveMilestone(milestoneId: string) {
    if (!order) return;
    const milestone = milestones.find((item) => item.id === milestoneId);
    if (!milestone) return;
    if (moneyInFlight.current) return;

    setEscrowError(null);

    // A funded order releases the money in the same click, because approving
    // work is what pays the professional. An unfunded order just records
    // approval and says so, rather than implying a payment happened.
    if (order.escrow_contract_id) {
      moneyInFlight.current = true;
      setEscrowBusy(true);
      try {
        await approveAndReleaseMilestone(order, milestone);
      } catch (error) {
        setEscrowError(
          error instanceof Error
            ? error.message
            : "The escrow release could not be completed.",
        );
      } finally {
        moneyInFlight.current = false;
        setEscrowBusy(false);
      }
      load();
      return;
    }

    moneyInFlight.current = true;
    setEscrowBusy(true);
    try {
      await approveMilestone(milestoneId);
      setEscrowError(
        "Approved. This order is not funded through escrow, so no payment was released.",
      );
      load();
    } catch {
      // This used to be an unhandled rejection: the button did nothing.
      setEscrowError("The approval was not saved. Please try again.");
    } finally {
      moneyInFlight.current = false;
      setEscrowBusy(false);
    }
  }

  async function handleFundOrder() {
    if (!order || moneyInFlight.current) return;
    moneyInFlight.current = true;
    setEscrowBusy(true);
    setEscrowError(null);
    try {
      const { contractId } = await fundOrderWithEscrow(order, milestones);
      // Re-open the same checkout link if the contract already exists.
      const { startEscrowCheckout } =
        await import("@/lib/payments/escrow-client");
      const url = await startEscrowCheckout(contractId);
      window.location.href = url;
    } catch (error) {
      setEscrowError(
        error instanceof Error
          ? error.message
          : "The escrow checkout could not be started.",
      );
    } finally {
      moneyInFlight.current = false;
      setEscrowBusy(false);
    }
  }

  async function handleUpdateMilestone(milestoneId: string, status: string) {
    setMilestoneError(null);
    try {
      await updateMilestone(milestoneId, {
        status: status as DbMarketplaceMilestone["status"],
      });
      load();
    } catch {
      setMilestoneError(
        t("That milestone could not be updated. Please try again."),
      );
    }
  }

  async function handleAddMilestone() {
    if (!order || !newMilestoneTitle.trim()) return;
    setMilestoneError(null);
    // Blank means "no amount yet". Anything typed has to be a real positive
    // amount: Number("abc") used to be saved as NaN.
    const typed = newMilestoneAmount.replace(/,/g, "").trim();
    const amount = typed === "" ? null : Number(typed);
    if (amount !== null && (!Number.isFinite(amount) || amount <= 0)) {
      setMilestoneError(
        t("Enter the milestone amount as a number above 0, or leave it blank."),
      );
      return;
    }
    setSubmitting(true);
    try {
      await createMilestone({
        order_id: order.id,
        title: newMilestoneTitle.trim(),
        sort_order: milestones.length + 1,
        amount,
      });
      setNewMilestoneTitle("");
      setNewMilestoneAmount("");
      setShowMilestoneForm(false);
      load();
    } catch {
      setMilestoneError(t("The milestone was not added. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitReview() {
    if (!order) return;
    setSubmitting(true);
    setReviewError(null);
    try {
      await submitOrderReview(
        order.id,
        isClient ? "client" : "pro",
        reviewRating,
        reviewText,
      );
      setShowReviewForm(false);
      load();
    } catch {
      setReviewError(t("Your review was not saved. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  if (!loading && !order) {
    return (
      <div className="mx-auto max-w-md py-20 text-center text-sm text-muted-foreground">
        <p role="alert">
          {t(
            "This order could not be opened. It may not exist, or you may not have access to it.",
          )}
        </p>
        <div className="mt-4 flex justify-center gap-3">
          {loadFailed && (
            <Button variant="outline" type="button" onClick={() => void load()}>
              {t("Try again")}
            </Button>
          )}
          <Button
            variant="ghost"
            type="button"
            onClick={() => navigate("/marketplace")}
          >
            {t("Back to marketplace")}
          </Button>
        </div>
      </div>
    );
  }

  if (loading || !order) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2
          aria-hidden="true"
          className="h-6 w-6 animate-spin text-brand-purple"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/50 dark:bg-background">
      <PageHeader
        variant="data"
        backTo="/marketplace"
        backLabel={t("Marketplace")}
        breadcrumbs={[
          { label: t("Home"), path: "/" },
          { label: t("Marketplace"), path: "/marketplace" },
          { label: t("Order") },
        ]}
        eyebrow={t("Order")}
        title={order.listing?.title || "Untitled Job"}
        subtitle={`${order.order_number} · ${PROJECT_TYPE_LABELS[order.listing?.project_type || "painting"]}`}
        actions={
          <div className="text-right">
            <p className="text-lg font-extrabold text-foreground dark:text-primary-foreground">
              {formatByCode(order.agreed_price, order.currency)}
            </p>
            {order.agreed_timeline_days && (
              <p className="text-xs text-muted-foreground">
                <Calendar
                  aria-hidden="true"
                  className="mr-0.5 inline h-3 w-3"
                />{" "}
                {order.agreed_timeline_days} days
              </p>
            )}
          </div>
        }
      />
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-border bg-card p-6 dark:border-white/5 dark:bg-card">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={classNames(
                "rounded-md px-2 py-0.5 text-xs font-semibold",
                STATUS_COLORS[order.status],
              )}
            >
              {ORDER_STATUS_LABELS[order.status]}
            </span>
          </div>

          {/* Participant info */}
          <div className="mt-4 flex items-center gap-3 border-t border-border/50 pt-4 dark:border-white/5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
              {order.pro_profile?.profile_image_url ? (
                <img
                  src={order.pro_profile.profile_image_url}
                  alt="Professional profile photo"
                  className="h-10 w-10 rounded-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span className="text-sm font-bold text-brand-purple">
                  {order.pro_profile?.display_name?.charAt(0) ?? "?"}
                </span>
              )}
            </div>
            <div>
              <Link
                to={`/pro-connect/${order.pro_profile?.slug}/`}
                className="text-sm font-semibold text-foreground hover:text-brand-purple dark:text-primary-foreground"
              >
                {order.pro_profile?.business_name ||
                  order.pro_profile?.display_name}
              </Link>
              {order.pro_profile?.verification_status === "verified" && (
                <span className="ml-1 inline-flex items-center gap-0.5 text-xs text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck aria-hidden="true" className="h-3 w-3" />{" "}
                  Verified
                </span>
              )}
            </div>
            <div className="ml-auto">
              <Link
                to="/messages"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-brand-purple hover:text-brand-purple dark:border-white/10 dark:text-muted-foreground/80"
              >
                <MessageSquare className="h-3.5 w-3.5" /> {t("Message")}
              </Link>
            </div>
          </div>

          {/* Payment status */}
          <div className="mt-3 flex items-center gap-2 text-xs">
            <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground dark:text-muted-foreground">
              Payment:{" "}
            </span>
            <span
              className={classNames(
                "font-semibold capitalize",
                order.payment_status === "unpaid"
                  ? "text-muted-foreground"
                  : "text-emerald-600 dark:text-emerald-400",
              )}
            >
              {(order.payment_status ?? "unpaid").replace(/_/g, " ")}
            </span>
          </div>

          {order.escrow_contract_id ? (
            <p className="mt-2 text-xs text-muted-foreground dark:text-muted-foreground">
              {t(
                "Escrow contract linked. Approving a milestone releases its payment.",
              )}
            </p>
          ) : (
            isClient && (
              <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3 dark:border-white/10">
                <p className="text-xs text-muted-foreground dark:text-muted-foreground">
                  {t(
                    "Fund this order through escrow so approved milestones can be paid out. Milestone amounts must add up to the agreed price.",
                  )}
                </p>
                <Button
                  variant="default"
                  onClick={handleFundOrder}
                  disabled={escrowBusy || milestones.length === 0}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  <Wallet aria-hidden="true" className="h-3.5 w-3.5" />
                  {escrowBusy
                    ? t("Starting checkout...")
                    : t("Fund with escrow")}
                </Button>
              </div>
            )
          )}

          {escrowError && (
            <p
              role="alert"
              className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"
            >
              {escrowError}
            </p>
          )}
        </div>

        {/* Status advancement */}
        {canAdvance && (isClient || isPro) && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-border bg-card p-4 dark:border-white/5 dark:bg-card">
            <p className="text-sm text-muted-foreground dark:text-muted-foreground">
              Current status:{" "}
              <span className="font-semibold text-card-foreground dark:text-primary-foreground">
                {ORDER_STATUS_LABELS[order.status]}
              </span>
            </p>
            <Button
              variant="default"
              onClick={handleAdvanceStatus}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Check aria-hidden="true" className="h-4 w-4" />
              )}
              {(nextStatus && NEXT_ACTION_LABEL[nextStatus]) ||
                (isPro ? "Mark Progress" : "Advance Status")}
            </Button>
          </div>
        )}

        {!isParticipant && (
          <p
            role="status"
            className="mt-6 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground dark:border-white/5"
          >
            {t(
              "You can view this order, but only the client and the professional on it can change it.",
            )}
          </p>
        )}

        {order && isParticipant && (
          <OrderDisputePanel
            orderId={order.id}
            status={order.status}
            isClient={isClient}
            canOpen={withinDisputeWindow(
              (order as unknown as { client_review_at?: string | null })
                .client_review_at,
            )}
            dispute={dispute}
            onChanged={load}
          />
        )}

        {actionError && (
          <p
            role="alert"
            className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
          >
            {actionError}
          </p>
        )}

        {/* Milestones */}
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground dark:text-muted-foreground">
              Milestones ({milestones.length})
            </h2>
            {isPro && canAdvance && (
              <Button
                variant="ghost"
                onClick={() => setShowMilestoneForm(!showMilestoneForm)}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-purple"
              >
                <Plus aria-hidden="true" className="h-3.5 w-3.5" />{" "}
                {t("Add milestone")}
              </Button>
            )}
          </div>

          {showMilestoneForm && (
            <div className="mb-3 flex gap-2">
              <input
                aria-label="Milestone title"
                type="text"
                value={newMilestoneTitle}
                onChange={(e) => setNewMilestoneTitle(e.target.value)}
                placeholder={t("Milestone title...")}
                className="flex-1 rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
              <input
                aria-label={t("Milestone amount")}
                type="number"
                min="0"
                step="0.01"
                value={newMilestoneAmount}
                onChange={(e) => setNewMilestoneAmount(e.target.value)}
                placeholder={t("Amount")}
                className="w-28 rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
              />
              <Button
                variant="default"
                onClick={handleAddMilestone}
                disabled={submitting || !newMilestoneTitle.trim()}
                className="rounded-lg px-4 py-2 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
              >
                {t("Add")}
              </Button>
            </div>
          )}

          {milestoneError && (
            <p
              role="alert"
              className="mb-3 text-sm text-red-600 dark:text-red-400"
            >
              {milestoneError}
            </p>
          )}
          {paymentSummary.rows.length > 0 && (
            <div className="mb-4 rounded-lg border border-border bg-card p-3 dark:border-white/5 dark:bg-card">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground dark:text-muted-foreground">
                  {t("Payments released")}
                </h3>
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {formatByCode(paymentSummary.totalPaid, order.currency)}
                </span>
              </div>
              <ul className="mt-2 space-y-1">
                {paymentSummary.rows.map((payment) => (
                  <li
                    key={payment.id}
                    className="flex items-center justify-between text-xs text-muted-foreground dark:text-muted-foreground"
                  >
                    <span>
                      {formatByCode(
                        payment.amount,
                        payment.currency || order.currency,
                      )}
                      {payment.provider ? ` · ${payment.provider}` : ""}
                      {payment.providerRef ? ` · ${payment.providerRef}` : ""}
                    </span>
                    <span
                      className={classNames(
                        "font-medium capitalize",
                        payment.status === "completed"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400",
                      )}
                    >
                      {payment.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <WorkerSafetyNotice className="mb-3" />

          {isClient && <ClientIdentityCard className="mb-3" />}

          {milestones.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-4 text-center text-sm text-muted-foreground dark:border-white/5 dark:bg-card">
              {t("No milestones yet.")}
            </p>
          ) : (
            <div className="space-y-2">
              {milestones.map((m, idx) => (
                <div
                  key={m.id}
                  className={classNames(
                    "rounded-lg border bg-card p-3 dark:bg-card",
                    m.status === "approved"
                      ? "border-emerald-300 dark:border-emerald-500/30"
                      : "border-border dark:border-white/5",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className={classNames(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                          m.status === "approved"
                            ? "bg-emerald-500 text-primary-foreground"
                            : m.status === "in_progress"
                              ? "bg-amber-500 text-primary-foreground"
                              : "bg-muted text-muted-foreground dark:bg-white/10 dark:text-muted-foreground",
                        )}
                      >
                        {m.status === "approved" ? (
                          <Check aria-hidden="true" className="h-3.5 w-3.5" />
                        ) : (
                          idx + 1
                        )}
                      </span>
                      <span className="text-sm font-medium text-foreground dark:text-primary-foreground">
                        {m.title}
                      </span>
                    </div>
                    {m.status !== "approved" && m.status !== "rejected" && (
                      <div className="flex items-center gap-1">
                        {isPro && m.status === "pending" && (
                          <Button
                            variant="ghost"
                            onClick={() =>
                              handleUpdateMilestone(m.id, "in_progress")
                            }
                            className="rounded-md border border-border px-2 py-1 text-xs font-medium text-muted-foreground hover:text-amber-600 dark:border-white/10 dark:text-muted-foreground/80"
                          >
                            {t("Start")}
                          </Button>
                        )}
                        {isClient && m.status === "in_progress" && (
                          <Button
                            variant="ghost"
                            onClick={() => handleApproveMilestone(m.id)}
                            disabled={escrowBusy}
                            className="inline-flex items-center gap-0.5 rounded-md bg-emerald-600 px-2 py-1 text-xs font-semibold text-primary-foreground hover:bg-emerald-700"
                          >
                            <Check aria-hidden="true" className="h-3 w-3" />{" "}
                            {order.escrow_contract_id
                              ? t("Approve & pay")
                              : t("Approve")}
                          </Button>
                        )}
                      </div>
                    )}
                    {isParticipant &&
                      m.status !== "approved" &&
                      m.status !== "rejected" && (
                        <MilestoneSafetyActions
                          orderId={order.id}
                          milestoneId={m.id}
                          role={isClient ? "client" : "pro"}
                          onDone={load}
                        />
                      )}
                    {m.status === "approved" && (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        ✓ Done
                      </span>
                    )}
                  </div>
                  {m.amount != null && (
                    <p className="mt-1 ml-8 text-xs font-semibold text-foreground dark:text-primary-foreground">
                      {formatByCode(Number(m.amount), order.currency)}
                    </p>
                  )}
                  {m.expected_date && (
                    <p className="mt-1 ml-8 text-xs text-muted-foreground dark:text-muted-foreground">
                      <Calendar
                        aria-hidden="true"
                        className="mr-0.5 inline h-2.5 w-2.5"
                      />
                      Expected: {new Date(m.expected_date).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Reviews */}
        {order.status === "completed" && (
          <div className="mt-6">
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted-foreground dark:text-muted-foreground">
              {t("Reviews")}
            </h2>
            <div className="space-y-3">
              {/* Client review */}
              {order.client_rating ? (
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5 dark:bg-card">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-semibold text-card-foreground dark:text-muted-foreground/80">
                      {t("Client")}
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                      {order.client_rating} / 5
                    </span>
                  </div>
                  {order.client_review && (
                    <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground/80">
                      {order.client_review}
                    </p>
                  )}
                </div>
              ) : isClient && !showReviewForm ? (
                <Button
                  variant="ghost"
                  onClick={() => setShowReviewForm(true)}
                  className="w-full rounded-lg border border-dashed border-border p-4 text-sm font-medium text-muted-foreground hover:border-brand-purple hover:text-brand-purple dark:border-white/10 dark:text-muted-foreground"
                >
                  {t("Leave a review for the pro worker")}
                </Button>
              ) : null}

              {/* Pro review */}
              {!order.pro_rating && isPro && !showReviewForm && (
                // The professional's half of the review was unreachable: the
                // form handled "Review the Client" but only the client had a
                // button to open it.
                <Button variant="ghost" onClick={() => setShowReviewForm(true)}>
                  {t("Leave a review for the client")}
                </Button>
              )}
              {order.pro_rating && (
                <div className="rounded-lg border border-border bg-card p-4 dark:border-white/5 dark:bg-card">
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-semibold text-card-foreground dark:text-muted-foreground/80">
                      {t("Pro Worker")}
                    </span>
                    <span className="text-sm font-semibold text-foreground">
                      {order.pro_rating} / 5
                    </span>
                  </div>
                  {order.pro_review && (
                    <p className="mt-2 text-sm text-muted-foreground dark:text-muted-foreground/80">
                      {order.pro_review}
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Review form */}
            {showReviewForm && (
              <div className="mt-3 rounded-xl border border-border bg-card p-4 dark:border-white/5 dark:bg-card">
                <h3 className="text-sm font-bold text-foreground dark:text-primary-foreground">
                  {isClient ? "Review the Pro Worker" : "Review the Client"}
                </h3>
                <div className="mt-2 flex gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Button
                      variant="ghost"
                      key={i}
                      onClick={() => setReviewRating(i + 1)}
                      className={`text-lg font-bold transition-colors ${
                        i < reviewRating
                          ? "text-amber-500"
                          : "text-muted-foreground/80 dark:text-muted-foreground"
                      }`}
                    >
                      {i + 1}
                    </Button>
                  ))}
                </div>
                {reviewError && (
                  <p
                    role="alert"
                    className="mb-2 text-sm text-red-600 dark:text-red-400"
                  >
                    {reviewError}
                  </p>
                )}
                <textarea
                  aria-label="Review comment"
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder={t("Share your experience...")}
                  rows={3}
                  className="mt-3 w-full rounded-lg border border-border px-3 py-2 text-sm dark:border-white/10 dark:bg-background dark:text-primary-foreground"
                />
                <div className="mt-2 flex gap-2">
                  <Button
                    variant="default"
                    onClick={handleSubmitReview}
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold hover:bg-primary/90 disabled:opacity-50"
                  >
                    {submitting ? (
                      <Loader2
                        aria-hidden="true"
                        className="h-4 w-4 animate-spin"
                      />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    Submit Review
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => setShowReviewForm(false)}
                    className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-muted-foreground dark:border-white/10 dark:text-muted-foreground/80"
                  >
                    {t("Cancel")}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
