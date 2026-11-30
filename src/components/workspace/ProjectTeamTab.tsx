import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  ShieldCheck,
  UserPlus,
  Mail,
  Check,
  X,
  Copy,
  CheckCheck,
  ExternalLink,
  Crown,
} from "lucide-react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { WORKSPACE_ROLES, type WorkspaceRole } from "@/types/workspace";
import type { DbContractorProject } from "@/types/database";
import { Button } from "@/components/ui/shadcn/button";
import { Input } from "@/components/ui/shadcn/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/shadcn/select";
import { useToast } from "@/components/ui/Toast";
import { useLanguage } from "@/lib/i18n";
import { inviteWorkspaceMember } from "@/lib/workspace/workspace-service";

interface Props {
  project: DbContractorProject;
}

export const ProjectTeamTab: React.FC<Props> = ({ project }) => {
  const { t } = useLanguage();
  const { members, activeWorkspace, can, refreshMembers } = useWorkspace();
  const { toast } = useToast();

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>("contractor");
  const [inviteTitle, setInviteTitle] = useState("");
  const [isInviting, setIsInviting] = useState(false);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [generatedInviteLink, setGeneratedInviteLink] = useState<string | null>(
    null,
  );
  const [hasCopiedLink, setHasCopiedLink] = useState(false);

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeWorkspace?.id) {
      toast({
        title: "Workspace required",
        message: "Active workspace is required to issue project invitations.",
        variant: "error",
      });
      return;
    }
    if (!inviteEmail.trim() || !inviteEmail.includes("@")) {
      toast({
        title: "Invalid email",
        message: "Please enter a valid collaborator email address.",
        variant: "error",
      });
      return;
    }

    setIsInviting(true);
    try {
      const { data, error } = await inviteWorkspaceMember(
        activeWorkspace.id,
        inviteEmail.trim(),
        inviteRole,
        inviteTitle.trim() || undefined,
      );

      if (error) {
        toast({
          title: "Invitation failed",
          message: error,
          variant: "error",
        });
      } else if (data) {
        const link = `${window.location.origin}/invite/${data.token}`;
        setGeneratedInviteLink(link);
        toast({
          title: "Invitation Generated",
          message: `Invited ${inviteEmail} as ${WORKSPACE_ROLES[inviteRole].label}`,
          variant: "success",
        });
        setInviteEmail("");
        setInviteTitle("");
        refreshMembers();
      }
    } finally {
      setIsInviting(false);
    }
  };

  const handleCopyLink = async () => {
    if (!generatedInviteLink) return;
    try {
      await navigator.clipboard.writeText(generatedInviteLink);
      setHasCopiedLink(true);
      toast({
        title: "Invite link copied to clipboard",
        variant: "success",
      });
      setTimeout(() => setHasCopiedLink(false), 3000);
    } catch {
      toast({
        title: "Failed to copy invite link",
        variant: "error",
      });
    }
  };

  const canManage = can("canManageMembers");

  return (
    <div className="space-y-6">
      {/* Unlimited Collaborators Banner */}
      <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-primary/10 text-primary shrink-0 mt-0.5">
            <Crown className="h-5 w-5 fill-current" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
              Unlimited Project Collaborators · Zero Per-Seat Fees
            </h4>
            <p className="text-xs text-muted-foreground mt-0.5 max-w-2xl">
              Invite your field superintendents, architects, quantity surveyors,
              artisans, and diaspora clients into this project without per-seat
              licensing penalties.
            </p>
          </div>
        </div>
        {canManage && !showInviteForm && (
          <Button
            onClick={() => setShowInviteForm(true)}
            size="sm"
            className="shrink-0 flex items-center gap-1.5"
          >
            <UserPlus className="h-4 w-4" /> {t("Quick Invite")}
          </Button>
        )}
      </div>

      {/* Quick Invite Form Card */}
      {showInviteForm && canManage && (
        <form
          onSubmit={handleSendInvite}
          className="p-5 rounded-xl border bg-card space-y-4"
        >
          <div className="flex items-center justify-between border-b pb-3">
            <div>
              <h4 className="font-semibold text-sm flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-primary" /> Invite
                Collaborator to Workspace & Project
              </h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                Recipient receives instant access based on their assigned role
                permissions.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowInviteForm(false);
                setGeneratedInviteLink(null);
              }}
            >
              {t("Close")}
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-5">
              <label
                htmlFor="collab-invite-email"
                className="text-xs font-medium text-foreground block mb-1"
              >
                Collaborator Email *
              </label>
              <Input
                id="collab-invite-email"
                type="email"
                placeholder="engineer@contractor.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
                className="text-xs"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="collab-invite-role"
                className="text-xs font-medium text-foreground block mb-1"
              >
                Project Role *
              </label>
              <Select
                value={inviteRole}
                onValueChange={(val: WorkspaceRole) => setInviteRole(val)}
              >
                <SelectTrigger id="collab-invite-role" className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="project_manager">
                    Project Manager (Full Ops)
                  </SelectItem>
                  <SelectItem value="contractor">Lead Contractor</SelectItem>
                  <SelectItem value="quantity_surveyor">
                    Quantity Surveyor (BOQ & Costs)
                  </SelectItem>
                  <SelectItem value="foreman">
                    Site Foreman (Logs & Labor)
                  </SelectItem>
                  <SelectItem value="architect">Project Architect</SelectItem>
                  <SelectItem value="finance_officer">
                    Finance Officer
                  </SelectItem>
                  <SelectItem value="viewer">
                    Client / Sponsor (Read-Only Viewer)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="collab-invite-title"
                className="text-xs font-medium text-foreground block mb-1"
              >
                Job Title (Optional)
              </label>
              <Input
                id="collab-invite-title"
                placeholder="e.g. Structural Consultant"
                value={inviteTitle}
                onChange={(e) => setInviteTitle(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <p className="text-[11px] text-muted-foreground">
              Selected role:{" "}
              <span className="font-semibold text-foreground">
                {WORKSPACE_ROLES[inviteRole].label}
              </span>{" "}
              — {WORKSPACE_ROLES[inviteRole].description}
            </p>
            <Button type="submit" size="sm" disabled={isInviting}>
              {isInviting ? t("Generating...") : t("Send / Create Invite")}
            </Button>
          </div>

          {generatedInviteLink && (
            <div className="mt-3 p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <Check className="h-4 w-4" /> Shareable Invitation Link Ready
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleCopyLink}
                  className="h-7 text-xs flex items-center gap-1"
                >
                  {hasCopiedLink ? (
                    <>
                      <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />{" "}
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Link
                    </>
                  )}
                </Button>
              </div>
              <input
                readOnly
                value={generatedInviteLink}
                className="w-full text-xs font-mono p-2 rounded border bg-background text-muted-foreground select-all"
              />
            </div>
          )}
        </form>
      )}

      {/* Main Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl border bg-card/60">
        <div>
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" /> Active Project Team &
            Access Control
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            Role-based access matrix governing estimates, daily logs, financial
            visibility, and blueprint submissions for {project.name}.
          </p>
        </div>
        {canManage && (
          <Button
            asChild
            variant="outline"
            className="flex items-center gap-1.5"
          >
            <Link to="/workspace-settings">
              <ExternalLink className="h-4 w-4" />
              {t("Workspace Settings")}
            </Link>
          </Button>
        )}
      </div>

      {/* Team Members List */}
      <div className="grid gap-4 md:grid-cols-2">
        {members.map((member) => {
          const roleConfig = WORKSPACE_ROLES[member.role] || {
            label: member.role,
            description: "Workspace collaborator",
            badgeColor: "bg-muted text-muted-foreground",
            canEditFinancials: false,
            canSubmitSiteLogs: false,
            canCreateEstimates: false,
            canUploadDrawings: false,
          };
          const displayName =
            member.profile?.full_name ||
            member.profile?.email?.split("@")[0] ||
            "Team Member";

          return (
            <div
              key={member.id}
              className="p-4 rounded-xl border bg-card flex flex-col justify-between space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm shrink-0 uppercase">
                    {displayName.charAt(0)}
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm leading-tight">
                      {displayName}
                    </h4>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Mail className="h-3 w-3" />
                      {member.profile?.email || "Unknown email"}
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${roleConfig.badgeColor}`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {roleConfig.label}
                </span>
              </div>

              <p className="text-xs text-muted-foreground">
                {roleConfig.description}
              </p>

              <div className="pt-2 border-t grid grid-cols-2 gap-1 text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  {roleConfig.canEditFinancials ? (
                    <Check className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <X className="h-3 w-3 text-muted-foreground/40" />
                  )}
                  <span>{t("Financial Management")}</span>
                </div>
                <div className="flex items-center gap-1">
                  {roleConfig.canSubmitSiteLogs ? (
                    <Check className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <X className="h-3 w-3 text-muted-foreground/40" />
                  )}
                  <span>{t("Site Shift Logs")}</span>
                </div>
                <div className="flex items-center gap-1">
                  {roleConfig.canCreateEstimates ? (
                    <Check className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <X className="h-3 w-3 text-muted-foreground/40" />
                  )}
                  <span>{t("Estimate / BOQ Creation")}</span>
                </div>
                <div className="flex items-center gap-1">
                  {roleConfig.canUploadDrawings ? (
                    <Check className="h-3 w-3 text-emerald-500" />
                  ) : (
                    <X className="h-3 w-3 text-muted-foreground/40" />
                  )}
                  <span>{t("Architectural Blueprints")}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Role Definitions Overview */}
      <div className="p-4 rounded-xl border bg-muted/20 space-y-3">
        <h4 className="font-semibold text-sm flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" /> FRELUX Enterprise
          Role Hierarchy
        </h4>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          {Object.values(WORKSPACE_ROLES).map((r) => (
            <div key={r.key} className="p-2.5 rounded-lg border bg-card/60">
              <span className="font-semibold block">{r.label}</span>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                {r.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
