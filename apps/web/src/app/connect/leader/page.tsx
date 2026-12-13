"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users,
  RefreshCw,
  LogOut,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  HeartHandshake,
  UserCheck,
  Compass,
  ClipboardList,
  Check,
  Loader2,
  UserPlus,
  X,
  GitBranch,
  Copy,
  Share2,
  Search,
  Trash2,
  Eye,
  Bell,
} from "lucide-react";

interface CoordinatedVolunteer {
  id: string;
  eventId: string;
  volunteerName: string;
  contactPhone: string;
  contactEmail: string | null;
  sevaArea: string;
  roleResponsibility: string | null;
  availabilitySchedule: string | null;
  status: "APPLIED" | "APPROVED" | "CONFIRMED" | "CHECKED_IN" | "COMPLETED" | "CANCELLED";
  checkedInAt: string | null;
  event?: {
    id: string;
    title: string;
    slug: string;
    startDate: string;
    status: string;
  };
}

interface ChecklistItem {
  id?: string;
  task?: string;
  text?: string;
  title?: string;
  name?: string;
  isCompleted?: boolean;
  done?: boolean;
}

interface AssignedSevaTask {
  id: string;
  eventId: string;
  title: string;
  description: string | null;
  sevaCategory: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  dueDate: string | null;
  checklists: ChecklistItem[] | null;
  event?: {
    id: string;
    title: string;
    slug: string;
    startDate: string;
  };
  assignedVolunteer?: {
    id: string;
    volunteerName: string;
    contactPhone: string;
    sevaArea: string;
  } | null;
}

interface SubLeaderSupporterLink {
  id: string;
  relationshipType: string;
  isPrimary: boolean;
  establishedAt: string;
  supporter: {
    id: string;
    displayName: string;
    contactPhoneE164: string;
    city: string | null;
    stateProvince: string | null;
  };
}

interface ChildLeaderItem {
  id: string;
  leadershipLevel: string;
  status: string;
  supporter: {
    id: string;
    displayName: string;
    contactPhoneE164: string;
    city: string | null;
    stateProvince: string | null;
  };
  supporterLinks?: SubLeaderSupporterLink[];
  _count: {
    childLeaders: number;
    supporterLinks: number;
  };
}

interface DirectSupporterItem {
  relationshipId: string;
  relationshipType: string;
  isPrimary: boolean;
  establishedAt: string;
  notes: string | null;
  supporter: {
    id: string;
    displayName: string;
    contactPhoneE164: string;
    contactEmail: string | null;
    city: string | null;
    stateProvince: string | null;
    createdAt: string;
    interests: {
      category: {
        displayName: string;
      };
    }[];
  };
}

interface RegisteredUserOption {
  id: string;
  displayName: string;
  contactPhoneE164: string;
  city: string | null;
}

interface LeaderNotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

interface LeaderDashboardData {
  leaderProfile: {
    id: string;
    leadershipLevel: string;
    status: string;
    approvedAt: string | null;
    referralCode?: string | null;
    supporter: {
      id: string;
      displayName: string;
      contactPhoneE164: string;
      city: string | null;
      stateProvince?: string | null;
      interests?: {
        interestId: string;
        category: { id: string; displayName: string };
      }[];
    };
    parentLeader: {
      id: string;
      leadershipLevel: string;
      supporter: {
        displayName: string;
        contactPhoneE164: string;
      };
    } | null;
  };
  metrics: {
    directChildLeadersCount: number;
    totalSubtreeLeadersCount: number;
    directSupportersCount: number;
    totalSubtreeSupportersCount: number;
    totalCoordinatedVolunteers?: number;
    checkedInVolunteersCount?: number;
    totalAssignedTasks?: number;
    completedTasksCount?: number;
  };
  directSupporters: DirectSupporterItem[];
  childLeaders: ChildLeaderItem[];
  coordinatedVolunteers?: CoordinatedVolunteer[];
  assignedSevaTasks?: AssignedSevaTask[];
  notifications?: LeaderNotificationItem[];
  unreadNotificationsCount?: number;
  eventRegistrationsSummary?: {
    eventId: string;
    title: string;
    slug: string;
    startDate: string;
    status: string;
    registrationCount: number;
    attendeeCount: number;
  }[];
}

function formatRoleLabel(level: string, hasParent: boolean): string {
  if (level === "SANCTUARY_LEAD" && !hasParent) return "Leader";
  if (level === "SUB_LEADER" || level === "AREA_COORDINATOR" || hasParent) return "Sub-Leader";
  return "Leader";
}

export default function LeaderDashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<LeaderDashboardData | null>(null);
  const [activeSubTab, setActiveSubTab] = useState<"tree" | "supporters" | "volunteers" | "tasks" | "notifications">("tree");
  const [supporterSearch, setSupporterSearch] = useState("");
  const [copiedRef, setCopiedRef] = useState(false);
  const [detailSupporter, setDetailSupporter] = useState<{
    id: string;
    name: string;
    phone: string;
    email?: string | null;
    location: string;
    assignedTo: string;
    isDirect: boolean;
    establishedAt: string;
    interests?: string[];
    notes?: string | null;
  } | null>(null);
  const [unassignTarget, setUnassignTarget] = useState<{ id: string; name: string } | null>(null);
  const [unassignSubmitting, setUnassignSubmitting] = useState(false);

  // Inline Leader OTP Login states
  const [loginPhone, setLoginPhone] = useState("");
  const [loginOtp, setLoginOtp] = useState("");
  const [loginStep, setLoginStep] = useState<"phone" | "otp">("phone");
  const [sessionFlowId, setSessionFlowId] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Local mutation states
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [volunteerFilter, setVolunteerFilter] = useState<string>("ALL");
  const [taskFilter, setTaskFilter] = useState<string>("ALL");

  // Assign Supporter Modal states
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [availableUsers, setAvailableUsers] = useState<RegisteredUserOption[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [targetNodeId, setTargetNodeId] = useState("");
  const [assignNotes, setAssignNotes] = useState("");
  const [assignSubmitting, setAssignSubmitting] = useState(false);

  const loadLeaderDashboard = useCallback(async () => {
    try {
      setRefreshing(true);
      const res = await fetch("/api/leader/dashboard", { cache: "no-store" });
      const json = await res.json();

      if (!res.ok || !json.success) {
        if (res.status === 401) {
          setNeedsAuth(true);
          setData(null);
          setError(null);
          return;
        }
        setNeedsAuth(false);
        setError(json.error || "Unable to load leader panel.");
        return;
      }

      setNeedsAuth(false);
      setData(json);
      setError(null);
    } catch {
      setError("Failed to connect to Gurusthan leader service.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router]);

  useEffect(() => {
    loadLeaderDashboard();
  }, [loadLeaderDashboard]);

  useEffect(() => {
    const onFocus = () => loadLeaderDashboard();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadLeaderDashboard]);

  const openAssignModal = async (defaultLeaderNodeId?: string) => {
    if (!data) return;
    setTargetNodeId(defaultLeaderNodeId || data.leaderProfile.id);
    setSelectedUserId("");
    setAssignNotes("");
    setAssignModalOpen(true);

    try {
      setLoadingUsers(true);
      const res = await fetch("/api/leader/supporters");
      const json = await res.json();
      if (res.ok && json.success) {
        setAvailableUsers(json.users || []);
      }
    } catch {
      // Keep modal open even if fetch fails
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleAssignSupporter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !targetNodeId) return;

    setAssignSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch("/api/leader/supporters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supporterId: selectedUserId,
          leaderNodeId: targetNodeId,
          relationshipType: "SEVA_COORDINATOR",
          isPrimary: true,
          notes: assignNotes.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedbackMsg({ text: json.error || "Could not assign supporter.", isError: true });
      } else {
        setFeedbackMsg({ text: json.message || "Supporter assigned to your tree." });
        setAssignModalOpen(false);
        await loadLeaderDashboard();
      }
    } catch {
      setFeedbackMsg({ text: "Network error while assigning supporter.", isError: true });
    } finally {
      setAssignSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "user" }),
    });
    setData(null);
    setNeedsAuth(true);
    setLoginStep("phone");
    setLoginOtp("");
    setDevOtp(null);
  };

  const handleLeaderRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setDevOtp(null);
    const cleaned = loginPhone.replace(/\D/g, "");
    if (cleaned.length < 10) {
      setLoginError("Please enter a valid 10-digit mobile number.");
      return;
    }
    const phoneE164 = `+91${cleaned.slice(-10)}`;
    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneE164 }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setLoginError(json.error || "Failed to send OTP.");
        return;
      }
      setSessionFlowId(json.sessionFlowId);
      setLoginStep("otp");
      if (json.devOtp) setDevOtp(json.devOtp);
    } catch {
      setLoginError("Network error requesting OTP.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLeaderVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    const cleaned = loginPhone.replace(/\D/g, "");
    const phoneE164 = `+91${cleaned.slice(-10)}`;
    setLoginLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionFlowId, phoneE164, otpCode: loginOtp.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setLoginError(json.error || "Invalid OTP.");
        return;
      }
      setNeedsAuth(false);
      setLoading(true);
      await loadLeaderDashboard();
    } catch {
      setLoginError("Network error verifying OTP.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleUpdateVolunteerStatus = async (volunteerId: string, newStatus: string) => {
    setUpdatingId(volunteerId);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/admin/events/volunteers/${volunteerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        setFeedbackMsg({ text: result.error || "Failed to update volunteer status.", isError: true });
      } else {
        setFeedbackMsg({ text: `Volunteer marked as ${newStatus.replace("_", " ")}.` });
        await loadLeaderDashboard();
      }
    } catch {
      setFeedbackMsg({ text: "Network error updating volunteer.", isError: true });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdateTaskStatus = async (taskId: string, newStatus: string) => {
    setUpdatingId(taskId);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/admin/events/seva-tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const result = await res.json();
      if (!res.ok || !result.success) {
        setFeedbackMsg({ text: result.error || "Failed to update seva task.", isError: true });
      } else {
        setFeedbackMsg({ text: `Task updated to ${newStatus.replace("_", " ")}.` });
        await loadLeaderDashboard();
      }
    } catch {
      setFeedbackMsg({ text: "Network error updating seva task.", isError: true });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleToggleChecklist = async (task: AssignedSevaTask, itemIndex: number) => {
    const rawList = Array.isArray(task.checklists) ? [...task.checklists] : [];
    if (!rawList[itemIndex]) return;
    const currentVal = Boolean(rawList[itemIndex].isCompleted ?? rawList[itemIndex].done);
    rawList[itemIndex] = {
      ...rawList[itemIndex],
      isCompleted: !currentVal,
      done: !currentVal,
    };

    setUpdatingId(`${task.id}-item-${itemIndex}`);
    try {
      const res = await fetch(`/api/admin/events/seva-tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checklists: rawList }),
      });
      const result = await res.json();
      if (res.ok && result.success) {
        await loadLeaderDashboard();
      }
    } catch {
      // Keep UI responsive
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF8F3] flex items-center justify-center text-[#231812]">
        <div className="text-center space-y-4">
          <div className="w-14 h-14 rounded-full border border-[#C5A15A]/40 bg-white flex items-center justify-center mx-auto shadow-sacred">
            <RefreshCw className="w-6 h-6 text-[#947228] animate-spin" />
          </div>
          <div>
            <h3 className="text-base font-serif tracking-widest uppercase text-[#231812] font-semibold">
              Gurusthan Connect
            </h3>
            <p className="text-xs text-[#735D4F] mt-1 font-mono">
              Loading your leader tree & seva workspace...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (needsAuth) {
    return (
      <div className="min-h-screen bg-[#FBF8F3] flex items-center justify-center p-6 text-[#231812]">
        <div className="max-w-md w-full bg-white border border-[#E5DFD3] rounded-lg p-8 shadow-sacred space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-full bg-[#FAF7F2] border border-[#EADDC7] flex items-center justify-center mx-auto text-[#947228]">
              <Compass className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-serif font-bold text-[#231812]">Leader Panel Sign-In</h1>
            <p className="text-xs text-[#5A4B41] leading-relaxed">
              Sign in with your appointed Leader mobile number and OTP to view your tree, Supporters, Volunteers, and Seva Tasks.
            </p>
          </div>

          {loginError && (
            <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-800">
              {loginError}
            </div>
          )}

          {loginStep === "phone" ? (
            <form onSubmit={handleLeaderRequestOtp} className="space-y-4">
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5A4B41] mb-1.5">
                  Leader Mobile Number
                </label>
                <div className="flex">
                  <span className="inline-flex items-center px-3 rounded-l border border-r-0 border-[#DFD3C3] bg-[#F2ECE1] text-xs font-mono text-[#5A4B41]">
                    +91
                  </span>
                  <input
                    type="tel"
                    required
                    value={loginPhone}
                    onChange={(e) => setLoginPhone(e.target.value)}
                    placeholder="6301865010"
                    className="w-full px-3.5 py-2.5 rounded-r border border-[#DFD3C3] bg-[#FAF7F2] text-sm font-mono text-[#231812] focus:outline-none focus:ring-2 focus:ring-[#C5A15A]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-2.5 px-4 rounded bg-[#231812] text-[#FBF8F3] text-xs uppercase tracking-widest font-semibold hover:bg-[#3D2C22] transition disabled:opacity-50"
              >
                {loginLoading ? "Sending OTP..." : "Send Verification Code"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLeaderVerifyOtp} className="space-y-4">
              {devOtp && (
                <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-mono flex items-center justify-between gap-2">
                  <span>
                    Dev OTP: <strong>{devOtp}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setLoginOtp(devOtp)}
                    className="px-2.5 py-1 rounded bg-emerald-700 text-white text-[10px] font-sans font-semibold uppercase tracking-wider hover:bg-emerald-800 transition"
                  >
                    Auto-Fill
                  </button>
                </div>
              )}
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5A4B41] mb-1.5">
                  Enter 6-Digit OTP
                </label>
                <input
                  type="text"
                  required
                  value={loginOtp}
                  onChange={(e) => setLoginOtp(e.target.value)}
                  placeholder="6-digit OTP"
                  className="w-full px-3.5 py-2.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-sm font-mono text-center tracking-widest text-[#231812] focus:outline-none focus:ring-2 focus:ring-[#C5A15A]"
                />
              </div>
              <button
                type="submit"
                disabled={loginLoading}
                className="w-full py-2.5 px-4 rounded bg-[#231812] text-[#FBF8F3] text-xs uppercase tracking-widest font-semibold hover:bg-[#3D2C22] transition disabled:opacity-50"
              >
                {loginLoading ? "Verifying..." : "Open Leader Panel"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginStep("phone");
                  setLoginOtp("");
                  setDevOtp(null);
                  setLoginError(null);
                }}
                className="w-full text-xs text-[#735D4F] hover:text-[#231812]"
              >
                ← Use a different mobile number
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-[#EAE4D9] flex flex-col gap-2 text-center text-xs">
            <Link href="/connect/admin" className="text-[#947228] hover:underline font-medium">
              Administrator? Open Admin Portal →
            </Link>
            <Link href="/" className="text-[#735D4F] hover:text-[#947228]">
              ← Return to Main Sanctuary Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FBF8F3] flex items-center justify-center p-6 text-[#231812]">
        <div className="max-w-md w-full bg-white border border-[#DECDB3] rounded-lg p-8 shadow-sacred text-center space-y-5">
          <div className="w-12 h-12 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto text-red-700">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-serif font-bold text-[#231812]">
              Leader Access Restricted
            </h2>
            <p className="text-xs text-[#735D4F] mt-2 leading-relaxed">
              {error || "Unable to retrieve your leader profile details."}
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2">
            <button
              onClick={loadLeaderDashboard}
              className="w-full py-2.5 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold hover:bg-[#3D2C22] transition"
            >
              Retry Connection
            </button>
            <Link
              href="/connect"
              className="w-full py-2.5 rounded border border-[#DECDB3] text-[#231812] text-xs font-semibold hover:bg-[#FAF7F2] transition block"
            >
              Return to Connect Hub
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { leaderProfile, metrics, directSupporters, childLeaders } = data;
  const volunteers = data.coordinatedVolunteers || [];
  const tasks = data.assignedSevaTasks || [];
  const notifications = data.notifications || [];
  const unreadNotificationsCount = data.unreadNotificationsCount || 0;
  const myRoleLabel = formatRoleLabel(leaderProfile.leadershipLevel, Boolean(leaderProfile.parentLeader));
  const leaderArea = [leaderProfile.supporter.city, leaderProfile.supporter.stateProvince].filter(Boolean).join(", ") || "Not specified";
  const leaderSevaList = (leaderProfile.supporter.interests || []).map((i) => i.category.displayName);
  const referralCode = leaderProfile.referralCode || "";
  const referralUrl =
    typeof window !== "undefined" && referralCode
      ? `${window.location.origin}/connect/register?ref=${encodeURIComponent(referralCode)}`
      : referralCode
      ? `/connect/register?ref=${encodeURIComponent(referralCode)}`
      : "";

  const handleCopyReferral = () => {
    if (!referralUrl) return;
    navigator.clipboard.writeText(referralUrl);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleUnassignSupporter = async () => {
    if (!unassignTarget) return;
    setUnassignSubmitting(true);
    setFeedbackMsg(null);
    try {
      const res = await fetch(`/api/leader/supporters/${unassignTarget.id}/unassign`, { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setFeedbackMsg({ text: json.error || "Failed to unassign supporter.", isError: true });
      } else {
        setFeedbackMsg({ text: json.message || "Supporter unassigned." });
        setUnassignTarget(null);
        await loadLeaderDashboard();
      }
    } catch {
      setFeedbackMsg({ text: "Network error while unassigning supporter.", isError: true });
    } finally {
      setUnassignSubmitting(false);
    }
  };

  const handleMarkNotificationsRead = async (notificationId?: string) => {
    try {
      await fetch("/api/leader/notifications/read", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notificationId ? { notificationId } : {}),
      });
      await loadLeaderDashboard();
    } catch {
      // ignore
    }
  };

  // Combined list of all supporters in this leader's tree (direct + under Sub-Leaders)
  const allTreeSupporters = [
    ...directSupporters.map((rel) => ({
      id: rel.relationshipId,
      name: rel.supporter.displayName,
      phone: rel.supporter.contactPhoneE164,
      email: rel.supporter.contactEmail,
      location: [rel.supporter.city, rel.supporter.stateProvince].filter(Boolean).join(", ") || "—",
      assignedTo: "Me (Direct)",
      isDirect: true,
      establishedAt: rel.establishedAt,
      interests: (rel.supporter.interests || []).map((i) => i.category.displayName),
      notes: rel.notes,
    })),
    ...childLeaders.flatMap((sub) =>
      (sub.supporterLinks || []).map((link) => ({
        id: link.id,
        name: link.supporter.displayName,
        phone: link.supporter.contactPhoneE164,
        email: null as string | null,
        location: [link.supporter.city, link.supporter.stateProvince].filter(Boolean).join(", ") || "—",
        assignedTo: `${sub.supporter.displayName} (Sub-Leader)`,
        isDirect: false,
        establishedAt: link.establishedAt,
        interests: [] as string[],
        notes: null as string | null,
      }))
    ),
  ];

  const filteredSupporters = allTreeSupporters.filter((s) => {
    const q = supporterSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.phone.toLowerCase().includes(q) ||
      s.location.toLowerCase().includes(q) ||
      s.assignedTo.toLowerCase().includes(q)
    );
  });

  const filteredVolunteers = volunteers.filter((v) => volunteerFilter === "ALL" || v.status === volunteerFilter);
  const filteredTasks = tasks.filter((t) => taskFilter === "ALL" || t.status === taskFilter);

  return (
    <div className="min-h-screen bg-[#FBF8F3] text-[#231812] flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-[#E5DFD3] px-6 py-4 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-sm bg-gradient-to-br from-[#F5E6CA] via-[#E5CCA0] to-[#C5A15A] border border-[#C5A15A] flex items-center justify-center text-[#231812] shadow-sm font-serif text-lg font-bold">
            GL
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-widest text-[#947228] font-sans font-semibold block">
              Leader Panel
            </span>
            <h1 className="text-lg sm:text-xl font-serif text-[#231812] font-semibold leading-tight">
              {leaderProfile.supporter.displayName}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#F2ECE1] border border-[#DECDB3] text-xs font-mono text-[#7A5B20] font-bold">
            <Compass className="w-3.5 h-3.5 text-[#947228]" />
            <span>{myRoleLabel}</span>
          </div>

          <button
            onClick={() => openAssignModal(leaderProfile.id)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold hover:bg-[#3D2C22] transition shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#C5A15A]" />
            <span>Assign Supporter</span>
          </button>

          <button
            onClick={loadLeaderDashboard}
            disabled={refreshing}
            className="p-2 rounded bg-white border border-[#DFD3C3] text-[#231812] hover:bg-[#FAF7F2] transition disabled:opacity-50 shadow-xs"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-[#947228]" : ""}`} />
          </button>

          <Link
            href="/connect/profile"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded bg-white border border-[#DFD3C3] text-[#231812] text-xs font-semibold hover:bg-[#FAF7F2] transition"
          >
            <span>My Profile</span>
            <ExternalLink className="w-3 h-3 text-[#806859]" />
          </Link>

          <button
            onClick={handleLogout}
            className="p-2 rounded text-red-700 hover:text-red-900 hover:bg-red-50 transition"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="p-6 sm:p-8 space-y-8 flex-1 max-w-7xl w-full mx-auto">
        {feedbackMsg && (
          <div
            className={`p-4 rounded-lg text-xs font-medium border flex items-center justify-between ${
              feedbackMsg.isError
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            <span>{feedbackMsg.text}</span>
            <button onClick={() => setFeedbackMsg(null)} className="text-xs underline ml-4 hover:opacity-75">
              Dismiss
            </button>
          </div>
        )}

        {/* Role Banner + A6 Profile Metadata + A1 Referral Link */}
        <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-300">
                  {leaderProfile.status}
                </span>
                <span className="text-xs text-[#735D4F] font-mono">
                  Role: <strong className="text-[#231812]">{myRoleLabel}</strong>
                </span>
                <span className="text-xs text-[#735D4F] font-mono">
                  • Area: <strong className="text-[#231812]">{leaderArea}</strong>
                </span>
              </div>
              <p className="text-xs text-[#5A4B41] leading-relaxed max-w-2xl">
                Manage the Supporters in your tree, coordinate Sub-Leaders, check in event volunteers, and track assigned seva tasks.
              </p>
              {leaderSevaList.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[#947228] mr-1">My Seva:</span>
                  {leaderSevaList.map((seva) => (
                    <span
                      key={seva}
                      className="px-2 py-0.5 rounded-full text-[10px] bg-[#F7F1E5] text-[#5C4518] border border-[#DFD3C3]"
                    >
                      {seva}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {leaderProfile.parentLeader && (
              <div className="p-3.5 rounded bg-[#FAF7F2] border border-[#E5DECF] space-y-1 text-xs shrink-0">
                <span className="text-[10px] uppercase font-bold text-[#947228] block">
                  Reporting To (Parent Leader)
                </span>
                <div className="font-semibold text-[#231812]">
                  {leaderProfile.parentLeader.supporter.displayName}
                </div>
                <div className="text-[11px] font-mono text-[#735D4F]">
                  {leaderProfile.parentLeader.supporter.contactPhoneE164}
                </div>
              </div>
            )}
          </div>

          {referralCode && (
            <div className="pt-4 border-t border-[#EAE4D9] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <span className="text-[10px] uppercase tracking-wider font-bold text-[#947228] block">
                  Devotee Referral Link (Auto-Assigns Under You)
                </span>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="px-2 py-0.5 rounded bg-[#231812] text-[#FBF8F3] font-mono font-semibold">
                    {referralCode}
                  </span>
                  <span className="font-mono text-[11px] text-[#5A4B41] truncate max-w-md">{referralUrl}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyReferral}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-xs font-semibold text-[#231812] hover:bg-[#EFE7D8] transition"
                >
                  {copiedRef ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 text-[#947228]" />}
                  <span>{copiedRef ? "Copied" : "Copy Link"}</span>
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `Namaste! Join Gurusthan Arunachalam Connect using my referral link: ${referralUrl}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>WhatsApp Share</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred space-y-2">
            <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-semibold block">
              My Supporters
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-serif text-[#231812] font-semibold">
                {allTreeSupporters.length}
              </span>
              <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-semibold border border-emerald-200">
                {metrics.directSupportersCount} Direct
              </span>
            </div>
            <p className="text-[11px] text-[#735D4F]">Total supporters in your tree</p>
          </div>

          <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred space-y-2">
            <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-semibold block">
              Sub-Leaders
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-serif text-[#947228] font-semibold">
                {childLeaders.length}
              </span>
              <span className="text-[10px] font-mono text-[#7A5B20] bg-[#F2ECE1] px-2 py-0.5 rounded">
                Reporting to Me
              </span>
            </div>
            <p className="text-[11px] text-[#735D4F]">Sub-Leaders under your guidance</p>
          </div>

          <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred space-y-2">
            <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-semibold block">
              Volunteers
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-serif text-[#231812] font-semibold">
                {metrics.totalCoordinatedVolunteers ?? volunteers.length}
              </span>
              <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-semibold border border-emerald-200">
                {metrics.checkedInVolunteersCount ?? 0} Checked In
              </span>
            </div>
            <p className="text-[11px] text-[#735D4F]">Assigned to your coordination</p>
          </div>

          <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred space-y-2">
            <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-semibold block">
              Seva Tasks
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-serif text-[#947228] font-semibold">
                {metrics.totalAssignedTasks ?? tasks.length}
              </span>
              <span className="text-[10px] font-mono text-[#7A5B20] bg-[#F2ECE1] px-2 py-0.5 rounded">
                {metrics.completedTasksCount ?? 0} Done
              </span>
            </div>
            <p className="text-[11px] text-[#735D4F]">Checklists & seva duties</p>
          </div>
        </div>

        {/* 4 Clean Tabs */}
        <div className="flex items-center gap-2 border-b border-[#E5DFD3] pb-3 overflow-x-auto">
          <button
            onClick={() => setActiveSubTab("tree")}
            className={`px-4 py-2 rounded text-xs font-sans uppercase tracking-wider font-semibold whitespace-nowrap transition ${
              activeSubTab === "tree"
                ? "bg-[#231812] text-[#FBF8F3] shadow-xs"
                : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
            }`}
          >
            My Tree
          </button>
          <button
            onClick={() => setActiveSubTab("supporters")}
            className={`px-4 py-2 rounded text-xs font-sans uppercase tracking-wider font-semibold whitespace-nowrap transition ${
              activeSubTab === "supporters"
                ? "bg-[#231812] text-[#FBF8F3] shadow-xs"
                : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
            }`}
          >
            Supporters ({allTreeSupporters.length})
          </button>
          <button
            onClick={() => setActiveSubTab("volunteers")}
            className={`px-4 py-2 rounded text-xs font-sans uppercase tracking-wider font-semibold whitespace-nowrap transition ${
              activeSubTab === "volunteers"
                ? "bg-[#231812] text-[#FBF8F3] shadow-xs"
                : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
            }`}
          >
            Volunteers ({volunteers.length})
          </button>
          <button
            onClick={() => setActiveSubTab("tasks")}
            className={`px-4 py-2 rounded text-xs font-sans uppercase tracking-wider font-semibold whitespace-nowrap transition ${
              activeSubTab === "tasks"
                ? "bg-[#231812] text-[#FBF8F3] shadow-xs"
                : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
            }`}
          >
            Seva Tasks ({tasks.length})
          </button>
          <button
            onClick={() => setActiveSubTab("notifications")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-sans uppercase tracking-wider font-semibold whitespace-nowrap transition ${
              activeSubTab === "notifications"
                ? "bg-[#231812] text-[#FBF8F3] shadow-xs"
                : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Notifications</span>
            {unreadNotificationsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#C5A15A] text-[#231812] text-[10px] font-mono font-bold">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
        </div>

        {/* Tab 1: My Tree */}
        {activeSubTab === "tree" && (
          <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EAE4D9] pb-4">
              <div>
                <h3 className="text-sm font-bold text-[#231812] flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-[#947228]" />
                  <span>My Leadership Tree</span>
                </h3>
                <p className="text-xs text-[#735D4F]">
                  Visual view of your direct Supporters and Sub-Leaders with their Supporters
                </p>
              </div>
              <button
                onClick={() => openAssignModal(leaderProfile.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold hover:bg-[#3D2C22] transition self-start"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#C5A15A]" />
                <span>Assign Supporter to My Tree</span>
              </button>
            </div>

            {/* Root: Me */}
            <div className="space-y-3">
              <div className="p-4 rounded-lg bg-[#FAF7F2] border border-[#C5A15A]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#F5E6CA] text-[#7A5B20] font-bold border border-[#C5A15A]">
                      {myRoleLabel} (You)
                    </span>
                    <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                      {leaderProfile.status}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="font-semibold text-sm text-[#231812]">
                      {leaderProfile.supporter.displayName}
                    </span>
                    <span className="text-xs font-mono text-[#5A4B41]">
                      {leaderProfile.supporter.contactPhoneE164}
                    </span>
                  </div>
                </div>
                <button
                  onClick={() => openAssignModal(leaderProfile.id)}
                  className="px-3 py-1.5 rounded bg-white border border-[#DFD3C3] text-xs font-semibold text-[#231812] hover:bg-[#231812] hover:text-[#FBF8F3] transition self-start sm:self-auto"
                >
                  + Add Direct Supporter
                </button>
              </div>

              {/* Direct Supporters under Me */}
              {directSupporters.length > 0 && (
                <div className="ml-6 sm:ml-10 space-y-2">
                  {directSupporters.map((rel) => (
                    <div
                      key={rel.relationshipId}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md bg-white border border-[#E5DFD3] text-xs"
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-mono text-[#947228] font-bold select-none">└─</span>
                        <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold">
                          Supporter
                        </span>
                        <span className="font-semibold text-[#231812]">{rel.supporter.displayName}</span>
                        <span className="font-mono text-[11px] text-[#5A4B41]">
                          {rel.supporter.contactPhoneE164}
                        </span>
                        {rel.supporter.city && (
                          <span className="text-[11px] text-[#735D4F]">• {rel.supporter.city}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Sub-Leaders & Their Supporters */}
              {childLeaders.length > 0 && (
                <div className="ml-6 sm:ml-10 space-y-4 pt-1">
                  {childLeaders.map((sub) => (
                    <div key={sub.id} className="space-y-2">
                      <div className="p-4 rounded-lg bg-white border border-[#E5DFD3] border-l-4 border-l-[#C5A15A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[#947228] font-bold select-none">└─</span>
                            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#EAE2D5] text-[#5C4518] font-bold border border-[#DFD3C3]">
                              Sub-Leader
                            </span>
                            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                              {sub.status}
                            </span>
                          </div>
                          <div className="flex items-baseline gap-2 pl-6">
                            <span className="font-semibold text-sm text-[#231812]">
                              {sub.supporter.displayName}
                            </span>
                            <span className="text-xs font-mono text-[#5A4B41]">
                              {sub.supporter.contactPhoneE164}
                            </span>
                            {sub.supporter.city && (
                              <span className="text-[11px] text-[#735D4F]">• {sub.supporter.city}</span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => openAssignModal(sub.id)}
                          className="px-3 py-1.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs font-semibold text-[#231812] hover:bg-[#231812] hover:text-[#FBF8F3] transition self-start sm:self-auto"
                        >
                          + Add Supporter under Sub-Leader
                        </button>
                      </div>

                      {/* Supporters under this Sub-Leader */}
                      {sub.supporterLinks && sub.supporterLinks.length > 0 && (
                        <div className="ml-8 sm:ml-12 space-y-2">
                          {sub.supporterLinks.map((link) => (
                            <div
                              key={link.id}
                              className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md bg-[#FAF7F2] border border-[#E8DEC8] text-xs"
                            >
                              <div className="flex items-center gap-2.5 flex-wrap">
                                <span className="font-mono text-[#947228] font-bold select-none">└─</span>
                                <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold">
                                  Supporter
                                </span>
                                <span className="font-semibold text-[#231812]">
                                  {link.supporter.displayName}
                                </span>
                                <span className="font-mono text-[11px] text-[#5A4B41]">
                                  {link.supporter.contactPhoneE164}
                                </span>
                                {link.supporter.city && (
                                  <span className="text-[11px] text-[#735D4F]">• {link.supporter.city}</span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {directSupporters.length === 0 && childLeaders.length === 0 && (
                <div className="p-8 text-center text-xs text-[#735D4F] border border-dashed border-[#DECDB3] rounded-lg">
                  No Supporters or Sub-Leaders in your tree yet. Click <strong>Assign Supporter</strong> to add one.
                </div>
              )}

              {/* My Tree Event Registrations per Event */}
              <div className="pt-5 mt-5 border-t border-[#E8DEC8]">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-serif text-sm font-bold text-[#231812]">
                    My Tree Event Registrations
                  </h4>
                  <span className="text-[11px] text-[#735D4F]">
                    Supporters in your tree registered per event
                  </span>
                </div>
                {!data.eventRegistrationsSummary || data.eventRegistrationsSummary.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[#735D4F] bg-[#FAF7F2] rounded-lg border border-[#E8DEC8]">
                    No event registrations from supporters in your tree yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {data.eventRegistrationsSummary.map((evt) => (
                      <div
                        key={evt.eventId}
                        className="p-3.5 rounded-lg bg-[#FAF7F2] border border-[#DFD3C3] flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="font-semibold text-xs text-[#231812]">{evt.title}</div>
                          <div className="text-[11px] text-[#735D4F] mt-0.5">
                            {new Date(evt.startDate).toLocaleDateString("en-IN", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-serif text-lg font-bold text-[#947228]">
                            {evt.registrationCount}
                          </div>
                          <div className="text-[10px] font-mono text-[#735D4F]">
                            {evt.attendeeCount} pax
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Supporters (A3 Search, A4 Unassign + Confirm, A5 Detail View) */}
        {activeSubTab === "supporters" && (
          <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
            <div className="p-4 border-b border-[#EAE4D9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#231812]">Supporters in Your Tree</h3>
                <p className="text-xs text-[#735D4F]">All supporters assigned directly to you or to your Sub-Leaders</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#735D4F] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={supporterSearch}
                    onChange={(e) => setSupporterSearch(e.target.value)}
                    placeholder="Search name, phone, city..."
                    className="pl-8 pr-3 py-1.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-xs text-[#231812] focus:outline-none focus:border-[#C5A15A]"
                  />
                </div>
                <button
                  onClick={() => openAssignModal(leaderProfile.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold hover:bg-[#3D2C22] transition"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#C5A15A]" />
                  <span>Assign Supporter</span>
                </button>
              </div>
            </div>

            {filteredSupporters.length === 0 ? (
              <div className="p-12 text-center text-[#735D4F] text-xs space-y-2">
                <HeartHandshake className="w-8 h-8 text-[#C5A15A] mx-auto" />
                <p>{supporterSearch ? "No supporters match your search." : "No supporters assigned to your tree yet."}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                      <th className="py-3.5 px-4">Supporter Name</th>
                      <th className="py-3.5 px-4">Mobile</th>
                      <th className="py-3.5 px-4">Location</th>
                      <th className="py-3.5 px-4">Assigned Under</th>
                      <th className="py-3.5 px-4">Added</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE4D9] font-sans">
                    {filteredSupporters.map((s) => (
                      <tr key={s.id} className="hover:bg-[#FAF7F2]/80 transition">
                        <td className="py-3.5 px-4 font-semibold text-[#231812]">{s.name}</td>
                        <td className="py-3.5 px-4 font-mono text-[#5A4B41]">{s.phone}</td>
                        <td className="py-3.5 px-4 text-[#5A4B41]">{s.location}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                              s.isDirect
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : "bg-[#F2ECE1] text-[#7A5B20] border-[#DECDB3]"
                            }`}
                          >
                            {s.assignedTo}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-[11px] font-mono text-[#735D4F]">
                          {new Date(s.establishedAt).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailSupporter(s)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-[11px] font-medium text-[#231812] hover:bg-[#EFE7D8]"
                            >
                              <Eye className="w-3 h-3 text-[#947228]" />
                              <span>Details</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setUnassignTarget({ id: s.id, name: s.name })}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 bg-red-50 text-[11px] font-medium text-red-700 hover:bg-red-100"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Volunteers */}
        {activeSubTab === "volunteers" && (
          <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden space-y-4">
            <div className="p-4 border-b border-[#EAE4D9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-[#231812]">Event Volunteers</h3>
                <p className="text-xs text-[#735D4F]">Track volunteer check-in, attendance, and completion</p>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
                {["ALL", "ENROLLED", "ASSIGNED", "CHECKED_IN", "COMPLETED", "CANCELLED"].map((st) => (
                  <button
                    key={st}
                    onClick={() => setVolunteerFilter(st)}
                    className={`px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition ${
                      volunteerFilter === st
                        ? "bg-[#231812] text-[#FBF8F3]"
                        : "bg-[#FAF7F2] border border-[#DECDB3] text-[#735D4F] hover:text-[#231812]"
                    }`}
                  >
                    {st.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            {filteredVolunteers.length === 0 ? (
              <div className="p-12 text-center text-[#735D4F] text-xs space-y-2">
                <Users className="w-8 h-8 text-[#C5A15A] mx-auto" />
                <p>No volunteers found matching the current filter.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                      <th className="py-3.5 px-4">Volunteer</th>
                      <th className="py-3.5 px-4">Event</th>
                      <th className="py-3.5 px-4">Seva Area</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE4D9] font-sans">
                    {filteredVolunteers.map((vol) => {
                      const isUpdating = updatingId === vol.id;
                      return (
                        <tr key={vol.id} className="hover:bg-[#FAF7F2]/80 transition">
                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-[#231812] block">{vol.volunteerName}</span>
                            <span className="text-[11px] font-mono text-[#735D4F]">{vol.contactPhone}</span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-medium text-[#231812] block">{vol.event?.title || "Event"}</span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded bg-[#F2ECE1] border border-[#DECDB3] text-[10px] font-mono text-[#7A5B20] uppercase font-bold">
                              {vol.sevaArea}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-emerald-100 text-emerald-800">
                              {vol.status.replace("_", " ")}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {vol.status !== "CHECKED_IN" && vol.status !== "COMPLETED" && (
                                <button
                                  onClick={() => handleUpdateVolunteerStatus(vol.id, "CHECKED_IN")}
                                  disabled={isUpdating}
                                  className="px-2.5 py-1 rounded bg-[#231812] text-[#FBF8F3] hover:bg-[#3D2C22] text-[10px] font-semibold transition inline-flex items-center gap-1"
                                >
                                  {isUpdating ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserCheck className="w-3 h-3 text-[#C5A15A]" />}
                                  <span>Check In</span>
                                </button>
                              )}
                              {vol.status === "CHECKED_IN" && (
                                <button
                                  onClick={() => handleUpdateVolunteerStatus(vol.id, "COMPLETED")}
                                  disabled={isUpdating}
                                  className="px-2.5 py-1 rounded bg-emerald-700 text-white hover:bg-emerald-800 text-[10px] font-semibold transition inline-flex items-center gap-1"
                                >
                                  {isUpdating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                  <span>Complete</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Seva Tasks */}
        {activeSubTab === "tasks" && (
          <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden space-y-4">
            <div className="p-4 border-b border-[#EAE4D9] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-[#231812]">Seva Tasks & Checklists</h3>
                <p className="text-xs text-[#735D4F]">Track duties and tick off checklist items</p>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
                {["ALL", "PENDING", "IN_PROGRESS", "COMPLETED"].map((st) => (
                  <button
                    key={st}
                    onClick={() => setTaskFilter(st)}
                    className={`px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider transition ${
                      taskFilter === st
                        ? "bg-[#231812] text-[#FBF8F3]"
                        : "bg-[#FAF7F2] border border-[#DECDB3] text-[#735D4F] hover:text-[#231812]"
                    }`}
                  >
                    {st.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="p-12 text-center text-[#735D4F] text-xs space-y-2">
                <ClipboardList className="w-8 h-8 text-[#C5A15A] mx-auto" />
                <p>No seva tasks found matching the current filter.</p>
              </div>
            ) : (
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-5">
                {filteredTasks.map((task) => {
                  const isUpdatingTask = updatingId === task.id;
                  const checklists = Array.isArray(task.checklists) ? task.checklists : [];
                  return (
                    <div
                      key={task.id}
                      className="rounded-lg bg-[#FAF7F2] border border-[#E8DEC8] p-5 space-y-4 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-amber-100 text-amber-800">
                            {task.priority}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-white border border-[#DECDB3] text-[#231812]">
                            {task.status.replace("_", " ")}
                          </span>
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-[#231812]">{task.title}</h4>
                          {task.description && <p className="text-xs text-[#5A4B41] mt-1">{task.description}</p>}
                        </div>
                        {checklists.length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-[#EAE4D9]">
                            {checklists.map((item, idx) => {
                              const checked = Boolean(item.isCompleted ?? item.done);
                              return (
                                <label
                                  key={idx}
                                  className={`flex items-start gap-2 p-2 rounded border text-xs cursor-pointer ${
                                    checked
                                      ? "bg-white border-emerald-200 text-[#735D4F] line-through"
                                      : "bg-white border-[#E5DFD3] text-[#231812]"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => handleToggleChecklist(task, idx)}
                                    className="mt-0.5 rounded border-[#C5A15A] text-[#947228]"
                                  />
                                  <span>{item.task || item.text || item.title || item.name || `Step ${idx + 1}`}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[#EAE4D9] flex items-center justify-end gap-2">
                        {task.status !== "COMPLETED" ? (
                          <button
                            onClick={() => handleUpdateTaskStatus(task.id, "COMPLETED")}
                            disabled={isUpdatingTask}
                            className="px-3 py-1 rounded bg-[#231812] text-[#FBF8F3] hover:bg-[#3D2C22] text-[10px] font-semibold inline-flex items-center gap-1"
                          >
                            {isUpdatingTask ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3 text-[#C5A15A]" />}
                            <span>Mark Done</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => handleUpdateTaskStatus(task.id, "IN_PROGRESS")}
                            disabled={isUpdatingTask}
                            className="px-2.5 py-1 rounded bg-white border border-[#DFD3C3] text-[#735D4F] text-[10px] font-semibold"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 5: Notifications (A8) */}
        {activeSubTab === "notifications" && (
          <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
            <div className="p-4 border-b border-[#EAE4D9] flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#231812] flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#947228]" />
                  <span>Leader Notifications</span>
                </h3>
                <p className="text-xs text-[#735D4F]">Updates on new supporters, attributed donations, and assigned seva tasks</p>
              </div>
              {unreadNotificationsCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleMarkNotificationsRead()}
                  className="px-3 py-1.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-xs font-semibold text-[#231812] hover:bg-[#EFE7D8] transition"
                >
                  Mark All Read
                </button>
              )}
            </div>
            {notifications.length === 0 ? (
              <div className="p-12 text-center text-xs text-[#735D4F] space-y-2">
                <Bell className="w-7 h-7 text-[#C5A15A] mx-auto" />
                <p>No notifications yet.</p>
              </div>
            ) : (
              <div className="divide-y divide-[#EAE4D9]">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-4 flex items-start justify-between gap-4 ${n.isRead ? "bg-white" : "bg-amber-50/50"}`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#F2ECE1] text-[#7A5B20] border border-[#DECDB3]">
                          {n.type}
                        </span>
                        <span className="text-xs font-semibold text-[#231812]">{n.title}</span>
                      </div>
                      <p className="text-xs text-[#5A4B41]">{n.body}</p>
                      <span className="text-[10px] font-mono text-[#8A7969] block">
                        {new Date(n.createdAt).toLocaleString("en-IN")}
                      </span>
                    </div>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkNotificationsRead(n.id)}
                        className="text-[11px] font-semibold text-[#947228] hover:underline shrink-0"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* A5 Supporter Detail Modal */}
      {detailSupporter && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DFD3] rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-3">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#947228] font-semibold block">
                  Supporter Details
                </span>
                <h3 className="text-lg font-serif font-bold text-[#231812]">{detailSupporter.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailSupporter(null)}
                className="p-1.5 rounded text-[#735D4F] hover:bg-[#FAF7F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-[#735D4F]">Mobile:</span>
                <span className="font-mono text-[#231812]">{detailSupporter.phone}</span>
              </div>
              {detailSupporter.email && (
                <div className="flex justify-between">
                  <span className="text-[#735D4F]">Email:</span>
                  <span className="text-[#231812]">{detailSupporter.email}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#735D4F]">Location:</span>
                <span className="text-[#231812]">{detailSupporter.location}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#735D4F]">Assigned Under:</span>
                <span className="font-semibold text-[#231812]">{detailSupporter.assignedTo}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#735D4F]">Joined Tree:</span>
                <span className="font-mono text-[#231812]">
                  {new Date(detailSupporter.establishedAt).toLocaleDateString()}
                </span>
              </div>
              {detailSupporter.interests && detailSupporter.interests.length > 0 && (
                <div className="pt-2 border-t border-[#EAE4D9]">
                  <span className="text-[#735D4F] block mb-1.5">Seva Interests:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {detailSupporter.interests.map((seva) => (
                      <span
                        key={seva}
                        className="px-2 py-0.5 rounded-full text-[10px] bg-[#F7F1E5] text-[#5C4518] border border-[#DFD3C3]"
                      >
                        {seva}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {detailSupporter.notes && (
                <div className="pt-2 border-t border-[#EAE4D9]">
                  <span className="text-[#735D4F] block mb-1">Notes:</span>
                  <p className="text-[#231812] bg-[#FAF7F2] p-2.5 rounded border border-[#EAE4D9]">{detailSupporter.notes}</p>
                </div>
              )}
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailSupporter(null)}
                className="px-4 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* A4 Unassign Supporter Confirmation Modal */}
      {unassignTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DFD3] rounded-xl max-w-sm w-full p-6 shadow-xl space-y-4">
            <h3 className="text-base font-serif font-bold text-[#231812]">Remove Supporter from Tree</h3>
            <p className="text-xs text-[#5A4B41] leading-relaxed">
              Are you sure you want to unassign <strong>{unassignTarget.name}</strong> from your leadership tree?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUnassignTarget(null)}
                className="px-3.5 py-2 rounded border border-[#DFD3C3] text-xs text-[#5A4B41] hover:bg-[#FAF7F2]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={unassignSubmitting}
                onClick={handleUnassignSupporter}
                className="px-4 py-2 rounded bg-red-700 text-white text-xs font-semibold hover:bg-red-800 disabled:opacity-50"
              >
                {unassignSubmitting ? "Removing..." : "Confirm Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Supporter to My Tree Modal */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5DFD3] rounded-xl max-w-md w-full p-6 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-3">
              <div>
                <h3 className="text-base font-serif font-bold text-[#231812]">Assign Supporter to My Tree</h3>
                <p className="text-[11px] text-[#735D4F]">Only leaders in your own branch can be selected.</p>
              </div>
              <button
                onClick={() => setAssignModalOpen(false)}
                className="p-1.5 rounded text-[#735D4F] hover:bg-[#FAF7F2]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAssignSupporter} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5A4B41] mb-1.5">
                  Select Registered User *
                </label>
                {loadingUsers ? (
                  <div className="py-2 text-[#735D4F]">Loading registered users...</div>
                ) : (
                  <select
                    required
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-[#231812]"
                  >
                    <option value="">-- Choose a Registered User --</option>
                    {availableUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.displayName} ({u.contactPhoneE164}){u.city ? ` - ${u.city}` : ""}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5A4B41] mb-1.5">
                  Assign Under *
                </label>
                <select
                  required
                  value={targetNodeId}
                  onChange={(e) => setTargetNodeId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-[#231812]"
                >
                  <option value={leaderProfile.id}>
                    {leaderProfile.supporter.displayName} (Me - Direct)
                  </option>
                  {childLeaders.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.supporter.displayName} (Sub-Leader)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5A4B41] mb-1.5">
                  Notes (Optional)
                </label>
                <input
                  type="text"
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="Optional note"
                  className="w-full px-3 py-2 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-[#231812]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="px-4 py-2 rounded border border-[#DFD3C3] text-[#5A4B41] hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assignSubmitting}
                  className="px-4 py-2 rounded bg-[#231812] text-[#FBF8F3] font-semibold hover:bg-[#3D2C22] disabled:opacity-50"
                >
                  {assignSubmitting ? "Assigning..." : "Assign Supporter"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
