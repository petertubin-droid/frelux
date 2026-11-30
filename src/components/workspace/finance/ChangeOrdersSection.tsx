import React, { useState } from "react";
import {
  FileSignature,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  Calendar,
  Layers,
  Trash2,
  TrendingUp,
  TrendingDown,
  Download,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import { Label } from "@/components/ui/shadcn/label";
import { Textarea } from "@/components/ui/shadcn/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/shadcn/select";
import { NumericInput } from "@/components/ui/NumericInput";
import { useToast } from "@/components/ui/Toast";
import { useLanguage } from "@/lib/i18n";
import { exportChangeOrdersCsv } from "@/lib/workspace/commercial-finance";
import { track } from "@/lib/analytics";

export interface ProjectChangeOrder {
  id: string;
  coNumber: string;
  title: string;
  description: string;
  tradePackage: string;
  costImpact: number;
  scheduleImpactDays: number;
  status: "draft" | "pending_review" | "approved" | "rejected";
  requestedBy: string;
  approvedBy?: string;
  date: string;
}

interface Props {
  projectId: string;
  currency: string;
  canEdit: boolean;
  changeOrders: ProjectChangeOrder[];
  onChangeOrdersChange: (orders: ProjectChangeOrder[]) => void;
  formatMoney: (amount: number) => string;
}

export const ChangeOrdersSection: React.FC<Props> = ({
  projectId,
  currency,
  canEdit,
  changeOrders,
  onChangeOrdersChange,
  formatMoney,
}) => {
  const { t } = useLanguage();
  const { toast } = useToast();

  const [showCreate, setShowCreate] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Form State
  const nextCoNumber = `CO-${String(changeOrders.length + 1).padStart(3, "0")}`;
  const [coNumber, setCoNumber] = useState(nextCoNumber);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [tradePackage, setTradePackage] = useState("Civil & Substructure");
  const [costImpact, setCostImpact] = useState<number>(0);
  const [scheduleImpactDays, setScheduleImpactDays] = useState<number>(0);
  const [requestedBy, setRequestedBy] = useState("Client Instruction");

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast({
        title: "Title is required",
        variant: "error",
      });
      return;
    }

    const newOrder: ProjectChangeOrder = {
      id: `co_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      coNumber: coNumber.trim() || nextCoNumber,
      title: title.trim(),
      description: description.trim(),
      tradePackage,
      costImpact,
      scheduleImpactDays,
      status: "pending_review",
      requestedBy: requestedBy.trim(),
      date: new Date().toISOString().slice(0, 10),
    };

    const updated = [newOrder, ...changeOrders];
    onChangeOrdersChange(updated);
    toast({
      title: "Change Order Logged",
      message: `${newOrder.coNumber} logged for review under AIA G701 / FIDIC standard`,
      variant: "success",
    });
    track("change_order_logged", {
      projectId,
      coNumber: newOrder.coNumber,
      costImpact: newOrder.costImpact,
      tradePackage: newOrder.tradePackage,
    });

    // Reset form
    setShowCreate(false);
    setTitle("");
    setDescription("");
    setCostImpact(0);
    setScheduleImpactDays(0);
    setCoNumber(`CO-${String(updated.length + 1).padStart(3, "0")}`);
  };

  const handleUpdateStatus = (
    orderId: string,
    status: "approved" | "rejected",
  ) => {
    const updated = changeOrders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status,
            approvedBy: status === "approved" ? "Project Manager" : undefined,
          }
        : o,
    );
    onChangeOrdersChange(updated);
    toast({
      title: `Change Order ${status === "approved" ? "Approved" : "Rejected"}`,
      message:
        status === "approved"
          ? "Revised contract sum updated"
          : "Variation excluded from contract total",
      variant: status === "approved" ? "success" : "info",
    });
  };

  const handleDelete = (orderId: string) => {
    const updated = changeOrders.filter((o) => o.id !== orderId);
    onChangeOrdersChange(updated);
    toast({
      title: "Change order deleted",
      variant: "info",
    });
  };

  const handleExportCsv = () => {
    const csv = exportChangeOrdersCsv(changeOrders, currency);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute(
      "download",
      `change_orders_register_${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({
      title: "Change orders register exported to CSV",
      variant: "success",
    });
  };

  const netApprovedCost = changeOrders
    .filter((o) => o.status === "approved")
    .reduce((sum, o) => sum + o.costImpact, 0);

  const netApprovedDays = changeOrders
    .filter((o) => o.status === "approved")
    .reduce((sum, o) => sum + o.scheduleImpactDays, 0);

  const pendingCount = changeOrders.filter(
    (o) => o.status === "pending_review",
  ).length;

  const filteredOrders = changeOrders.filter((o) => {
    if (filterStatus !== "all" && o.status !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        o.coNumber.toLowerCase().includes(q) ||
        o.title.toLowerCase().includes(q) ||
        o.tradePackage.toLowerCase().includes(q) ||
        o.requestedBy.toLowerCase().includes(q) ||
        (o.description || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl border bg-card space-y-1">
          <span className="text-xs text-muted-foreground block">
            Net Approved Variations (AIA G701)
          </span>
          <div className="flex items-center gap-1.5">
            {netApprovedCost >= 0 ? (
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            ) : (
              <TrendingDown className="h-4 w-4 text-rose-600" />
            )}
            <span
              className={`text-xl font-bold font-mono ${
                netApprovedCost >= 0 ? "text-foreground" : "text-rose-600"
              }`}
            >
              {netApprovedCost >= 0 ? "+" : ""}
              {formatMoney(netApprovedCost)}
            </span>
          </div>
          <span className="text-xs text-muted-foreground block">
            Applied directly to the revised contract sum
          </span>
        </div>

        <div className="p-4 rounded-xl border bg-card space-y-1">
          <span className="text-xs text-muted-foreground block">
            Schedule Impact (Time Extension)
          </span>
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-primary" />
            <span className="text-xl font-bold font-mono text-foreground">
              {netApprovedDays > 0 ? `+${netApprovedDays}` : netApprovedDays}{" "}
              Days
            </span>
          </div>
          <span className="text-xs text-muted-foreground block">
            Approved calendar delay / acceleration
          </span>
        </div>

        <div className="p-4 rounded-xl border bg-card space-y-1">
          <span className="text-xs text-muted-foreground block">
            Pending Variations Under Review
          </span>
          <div className="flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            <span className="text-xl font-bold font-mono text-amber-600">
              {pendingCount}
            </span>
          </div>
          <span className="text-xs text-muted-foreground block">
            Awaiting Quantity Surveyor / Client approval
          </span>
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl border bg-card/60">
        <div>
          <h4 className="font-semibold text-base flex items-center gap-2">
            <FileSignature className="h-5 w-5 text-primary" /> Change Orders
            Ledger (AIA G701 / FIDIC)
          </h4>
          <p className="text-xs text-muted-foreground mt-0.5">
            Formal adjustments to project scope, contract sum, and completion
            schedule with full audit trail.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {changeOrders.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 text-xs"
              title="Export change orders to CSV"
            >
              <Download className="h-3.5 w-3.5" />{" "}
              {t("Export Variations (CSV)")}
            </Button>
          )}
          {canEdit && !showCreate && (
            <Button
              onClick={() => {
                setCoNumber(
                  `CO-${String(changeOrders.length + 1).padStart(3, "0")}`,
                );
                setShowCreate(true);
              }}
              size="sm"
              className="flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" /> Log Change Order
            </Button>
          )}
        </div>
      </div>

      {/* New Change Order Form */}
      {showCreate && canEdit && (
        <form
          onSubmit={handleCreateSubmit}
          className="p-5 rounded-xl border bg-card space-y-4"
        >
          <div className="flex items-center justify-between border-b pb-3">
            <h4 className="font-semibold text-sm flex items-center gap-2">
              <FileSignature className="h-4 w-4 text-primary" /> Record Contract
              Change Order (AIA G701)
            </h4>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowCreate(false)}
            >
              {t("Cancel")}
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-3">
              <Label htmlFor="co-number" className="text-xs">
                {t("CO Number")} *
              </Label>
              <Input
                id="co-number"
                value={coNumber}
                onChange={(e) => setCoNumber(e.target.value)}
                required
                className="text-xs mt-1 font-mono"
              />
            </div>

            <div className="sm:col-span-9">
              <Label htmlFor="co-title" className="text-xs">
                {t("Change Order Title / Scope Summary")} *
              </Label>
              <Input
                id="co-title"
                placeholder="e.g. Additional foundation pile reinforcement due to high groundwater table"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="text-xs mt-1"
              />
            </div>

            <div className="sm:col-span-4">
              <Label htmlFor="co-trade" className="text-xs">
                {t("Trade / Spec Section")}
              </Label>
              <Select value={tradePackage} onValueChange={setTradePackage}>
                <SelectTrigger id="co-trade" className="text-xs mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Civil & Substructure">
                    Civil & Substructure
                  </SelectItem>
                  <SelectItem value="Structural Concrete">
                    Structural Concrete
                  </SelectItem>
                  <SelectItem value="Masonry & Partitions">
                    Masonry & Partitions
                  </SelectItem>
                  <SelectItem value="Roofing & Waterproofing">
                    Roofing & Waterproofing
                  </SelectItem>
                  <SelectItem value="Electrical & MEP">
                    Electrical & MEP
                  </SelectItem>
                  <SelectItem value="Plumbing & Drainage">
                    Plumbing & Drainage
                  </SelectItem>
                  <SelectItem value="Doors, Windows & Glazing">
                    Doors, Windows & Glazing
                  </SelectItem>
                  <SelectItem value="Finishes & Screeding">
                    Finishes & Screeding
                  </SelectItem>
                  <SelectItem value="External Works & Landscaping">
                    External Works & Landscaping
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-4">
              <Label htmlFor="co-requested-by" className="text-xs">
                {t("Originating Party / Requested By")}
              </Label>
              <Input
                id="co-requested-by"
                value={requestedBy}
                onChange={(e) => setRequestedBy(e.target.value)}
                placeholder="e.g. Client Instruction"
                className="text-xs mt-1"
              />
            </div>

            <div className="sm:col-span-4">
              <Label htmlFor="co-cost" className="text-xs">
                {t("Cost Impact")} ({currency})
              </Label>
              <NumericInput
                id="co-cost"
                value={costImpact}
                onValueChange={(val: number) => setCostImpact(val || 0)}
                placeholder="Positive for addition, negative for deduction"
                className="text-xs mt-1"
              />
            </div>

            <div className="sm:col-span-4">
              <Label htmlFor="co-schedule" className="text-xs">
                {t("Schedule Extension")} ({t("Days")})
              </Label>
              <NumericInput
                id="co-schedule"
                value={scheduleImpactDays}
                onValueChange={(val: number) => setScheduleImpactDays(val || 0)}
                placeholder="e.g. 5 days"
                className="text-xs mt-1"
              />
            </div>

            <div className="sm:col-span-12">
              <Label htmlFor="co-description" className="text-xs">
                {t("Engineering Justification / Scope Description")}
              </Label>
              <Textarea
                id="co-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detailed explanation of the site condition or client request justifying the scope and cost modification..."
                rows={3}
                className="text-xs mt-1"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowCreate(false)}
            >
              {t("Cancel")}
            </Button>
            <Button type="submit" size="sm">
              {t("Submit Change Order for Approval")}
            </Button>
          </div>
        </form>
      )}

      {/* Change Orders List */}
      <div className="rounded-xl border bg-card overflow-hidden">
        <div className="p-4 border-b bg-muted/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-foreground">
              Filter Orders:
            </span>
            <div className="flex items-center gap-1 text-xs">
              {["all", "pending_review", "approved", "rejected"].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1 rounded-md transition-colors capitalize ${
                    filterStatus === st
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search variations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
            <span className="text-xs text-muted-foreground font-mono shrink-0">
              {filteredOrders.length} of {changeOrders.length}
            </span>
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center rounded-xl space-y-3">
            <FileSignature className="h-10 w-10 text-muted-foreground/40 mx-auto" />
            <h4 className="font-semibold text-sm">
              No Change Orders in this view
            </h4>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Track project variations and schedule changes here to maintain
              commercial integrity.
            </p>
            {canEdit && !showCreate && (
              <Button
                onClick={() => setShowCreate(true)}
                size="sm"
                variant="outline"
              >
                <Plus className="h-4 w-4 mr-1.5" /> Log First Change Order
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y">
            {filteredOrders.map((order) => (
              <div
                key={order.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/10 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-0.5 rounded font-mono text-xs font-bold bg-muted text-foreground border">
                      {order.coNumber}
                    </span>
                    <span className="font-semibold text-sm text-foreground">
                      {order.title}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                        order.status === "approved"
                          ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                          : order.status === "rejected"
                            ? "bg-rose-500/10 text-rose-600 border-rose-500/20"
                            : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                      }`}
                    >
                      {order.status.replace("_", " ").toUpperCase()}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {order.description || "No additional description provided."}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-1">
                    <span className="flex items-center gap-1">
                      <Layers className="h-3 w-3" /> {order.tradePackage}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" /> {order.date}
                    </span>
                    {order.scheduleImpactDays !== 0 && (
                      <span className="font-mono text-foreground">
                        Schedule:{" "}
                        {order.scheduleImpactDays > 0
                          ? `+${order.scheduleImpactDays}`
                          : order.scheduleImpactDays}{" "}
                        days
                      </span>
                    )}
                    {order.approvedBy && (
                      <span className="text-emerald-600">
                        Approved by {order.approvedBy}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-row sm:flex-col items-end justify-between sm:justify-center gap-2 shrink-0">
                  <span
                    className={`font-mono font-bold text-sm ${
                      order.costImpact >= 0
                        ? "text-foreground"
                        : "text-rose-600"
                    }`}
                  >
                    {order.costImpact >= 0 ? "+" : ""}
                    {formatMoney(order.costImpact)}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {canEdit && order.status === "pending_review" && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleUpdateStatus(order.id, "approved")
                          }
                          className="h-7 text-xs text-emerald-600 border-emerald-500/30 hover:bg-emerald-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleUpdateStatus(order.id, "rejected")
                          }
                          className="h-7 text-xs text-rose-600 border-rose-500/30 hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5 mr-1" /> Reject
                        </Button>
                      </>
                    )}
                    {canEdit && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDelete(order.id)}
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
