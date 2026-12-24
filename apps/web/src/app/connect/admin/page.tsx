"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  Sparkles,
  ShieldCheck,
  Search,
  Filter,
  Download,
  RefreshCw,
  LogOut,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  CheckCircle2,
  Phone,
  Mail,
  MapPin,
  ShieldAlert,
  Menu,
  X,
  Eye,
  Database,
  Lock,
  HeartHandshake,
  FileSpreadsheet,
  Globe,
  KeyRound,
  FileCheck2,
  Calendar,
  Layers,
  Code,
  Network,
  GitBranch,
  UserPlus,
  ArrowRightLeft,
  AlertTriangle,
  Compass,
  Check,
  Clock,
  Briefcase,
  CreditCard,
  Receipt,
  RotateCcw,
  Printer,
  FileText,
  Share2,
  Copy,
  Building,
  Coins,
  Plus,
  Wallet,
  Scale,
  Activity,
} from "lucide-react";
import { formatINR, formatPaisaINR } from "@gurusthan/shared";
import { EventsManagementSection } from "@/components/admin/EventsManagementSection";

interface SupporterInterestItem {
  interestId: string;
  recordedAt?: string;
  category: {
    id: string;
    code?: string;
    displayName: string;
    description?: string;
  };
}

interface SupporterConsentItem {
  id: string;
  consentType: string;
  purpose: string;
  channel: string;
  consentVersion: string;
  isGranted: boolean;
  ipAddress?: string | null;
  userAgent?: string | null;
  recordedAt: string;
}

interface SupporterAccountAccessItem {
  id: string;
  accessType: string;
  isActive: boolean;
  grantedAt: string;
  user: {
    id: string;
    email?: string | null;
    isActive: boolean;
    phoneAssociations?: { phoneE164: string; isPrimary: boolean }[];
  };
}

interface SupporterItem {
  id: string;
  displayName: string;
  firstName?: string;
  lastName?: string | null;
  contactPhoneE164: string;
  whatsappPhoneE164?: string | null;
  contactEmail: string | null;
  city: string | null;
  stateProvince: string | null;
  country: string;
  postalCode: string | null;
  preferredLanguage: string;
  photoUrl?: string | null;
  audioUrl?: string | null;
  profileStatus: string;
  createdAt: string;
  interests: SupporterInterestItem[];
  consents?: SupporterConsentItem[];
  accountAccesses?: SupporterAccountAccessItem[];
}

function extractInterestedIn(consents?: SupporterConsentItem[]): string | null {
  const matches = (consents || [])
    .filter((c) => c.purpose?.startsWith("INTERESTED_IN:"))
    .map((c) => c.purpose.replace("INTERESTED_IN:", "").trim())
    .filter(Boolean);
  return matches.length > 0 ? Array.from(new Set(matches)).join(", ") : null;
}

function extractReferralDetails(consents?: SupporterConsentItem[]): { name: string | null; phone: string | null } {
  const nameMatch = consents?.find((c) => c.purpose?.startsWith("REFERRAL_NAME:"));
  const phoneMatch = consents?.find((c) => c.purpose?.startsWith("REFERRAL_PHONE:"));
  return {
    name: nameMatch ? nameMatch.purpose.replace("REFERRAL_NAME:", "").trim() : null,
    phone: phoneMatch ? phoneMatch.purpose.replace("REFERRAL_PHONE:", "").trim() : null,
  };
}

function isWillingAnnaprasadam1L(consents?: SupporterConsentItem[]): boolean {
  return Boolean(consents?.some((c) => c.purpose === "WILLING_ANNAPRASADAM_1L" && c.isGranted));
}

interface AdminStats {
  totalSupporters: number;
  activeSupporters: number;
  verifiedPhoneSupporters: number;
  identityVerifiedSupporters?: number;
  totalUserAccounts?: number;
  totalConsentsGranted?: number;
  totalAuditLogs?: number;
  totalActiveInterests?: number;
  interestStats: { id: string; name: string; code?: string; count: number }[];
  languageStats?: { code: string; name: string; count: number }[];
  recentSupporters: {
    id: string;
    displayName: string;
    contactPhoneE164: string;
    city: string | null;
    createdAt: string;
    interests: string[];
  }[];
}

interface AuditLogItem {
  id: string;
  action: string;
  targetEntity: string;
  targetId: string;
  clientIp: string | null;
  recordHash: string;
  prevRecordHash: string;
  sanitizedDiff: Record<string, unknown>;
  createdAt: string;
  actorPhone: string;
}

interface LeaderNodeItem {
  id: string;
  supporterId: string;
  leadershipLevel: "SANCTUARY_LEAD" | "AREA_COORDINATOR" | "SUB_LEADER";
  status: "PROPOSED" | "UNDER_REVIEW" | "ACTIVE" | "SUSPENDED" | "RETIRED";
  parentLeaderId: string | null;
  approvedAt?: string | null;
  retiredAt?: string | null;
  approvalNotes?: string | null;
  createdAt: string;
  supporter: {
    id: string;
    displayName: string;
    contactPhoneE164: string;
    contactEmail?: string | null;
    city?: string | null;
    stateProvince?: string | null;
  };
  parentLeader?: {
    id: string;
    leadershipLevel: string;
    status: string;
    supporter: {
      displayName: string;
      contactPhoneE164: string;
    };
  } | null;
  _count?: {
    childLeaders: number;
    supporterLinks: number;
  };
  supporterLinks?: {
    id: string;
    relationshipType: string;
    isPrimary: boolean;
    supporter: {
      id: string;
      displayName: string;
      contactPhoneE164: string;
      city?: string | null;
    };
  }[];
}

interface LeaderTreeNode extends LeaderNodeItem {
  children: LeaderTreeNode[];
  directSupporterCount: number;
  totalSubtreeSupportersCount: number;
}

interface LeaderHistoryItem {
  id: string;
  previousStatus: string | null;
  newStatus: string;
  reason: string | null;
  effectiveFrom: string;
  changedBy?: {
    phoneAssociations?: { phoneE164: string }[];
  } | null;
  previousParent?: {
    leadershipLevel: string;
    supporter: { displayName: string };
  } | null;
  newParent?: {
    leadershipLevel: string;
    supporter: { displayName: string };
  } | null;
}

interface AdminDonationItem {
  id: string;
  receiptNumber: string;
  amountPaisa: number;
  amountRupees?: number;
  currency: string;
  purpose: string;
  settlementStatus: string;
  paymentMethod: string;
  donorType: string;
  donorName: string;
  contactPhone: string;
  contactEmail?: string | null;
  panMasked?: string | null;
  referralCode?: string | null;
  attributedLeaderName?: string | null;
  totalRefundedPaisa: number;
  totalRefundedRupees?: number;
  settledAt?: string | null;
  createdAt: string;
  notes?: string | null;
  is80gCompliant: boolean;
}

interface DonationFinancialStats {
  totalAmountPaisa?: number;
  totalAmountRupees?: number;
  todayAmountPaisa?: number;
  todayAmountRupees?: number;
  monthAmountPaisa?: number;
  monthAmountRupees?: number;
  totalDonationsCount: number;
  totalRefundedPaisa?: number;
  purposeBreakdown: { purpose: string; count: number; totalPaisa?: number; totalRupees?: number }[];
  statusBreakdown?: { settlementStatus: string; count: number; totalPaisa?: number }[];
  paymentMethodBreakdown?: { paymentMethod: string; count: number; totalPaisa?: number }[];
}

interface ReferralCodeItem {
  id: string;
  code: string;
  isActive: boolean;
  totalDonationsCount?: number;
  totalAmountPaisa?: number;
  createdAt: string;
  expiresAt?: string | null;
  leader?: {
    id: string;
    level?: string;
    name?: string;
    phone?: string;
    leadershipLevel?: string;
    supporter?: {
      id?: string;
      displayName?: string;
      contactPhoneE164?: string;
    };
  } | null;
  stats?: {
    donationsCount: number;
    totalAmountRupees: number;
  };
}

interface DonorClaimItem {
  id: string;
  donorId: string;
  supporterId: string;
  status: string;
  claimantPhone: string;
  idDocumentType?: string | null;
  createdAt: string;
  donor: {
    legalName: string;
    phone: string;
    email?: string | null;
    totalDonationsPaisa: number;
    donationsCount: number;
  };
  supporter: {
    displayName: string;
    contactPhoneE164: string;
  };
}

type TabType =
  | "overview"
  | "devotees"
  | "network"
  | "donations"
  | "expenses"
  | "reconciliation"
  | "events"
  | "seva"
  | "audit"
  | "sessions";

export default function StandaloneAdminDashboard() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<TabType>("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // User session & roles
  const [adminPhone, setAdminPhone] = useState("");
  const [adminRoles, setAdminRoles] = useState<string[]>([]);

  // Dedicated Admin Login Form State
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Dashboard Data
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [supporters, setSupporters] = useState<SupporterItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [availableActions, setAvailableActions] = useState<string[]>([]);

  // Leadership & Network Data
  const [leaders, setLeaders] = useState<LeaderNodeItem[]>([]);
  const [leaderTree, setLeaderTree] = useState<LeaderTreeNode[]>([]);
  const [networkViewMode, setNetworkViewMode] = useState<"tree" | "table">("tree");
  const [leaderSearch, setLeaderSearch] = useState("");
  const [leaderLevelFilter, setLeaderLevelFilter] = useState("");
  const [leaderStatusFilter, setLeaderStatusFilter] = useState("");

  // Modals & Action Drawers
  const [appointModalOpen, setAppointModalOpen] = useState(false);
  const [reassignModalLeader, setReassignModalLeader] = useState<LeaderNodeItem | null>(null);
  const [statusModalLeader, setStatusModalLeader] = useState<LeaderNodeItem | null>(null);
  const [assignDevoteeLeader, setAssignDevoteeLeader] = useState<LeaderNodeItem | null>(null);
  const [inspectingLeaderNode, setInspectingLeaderNode] = useState<{
    leader: LeaderNodeItem;
    childLeaders: LeaderNodeItem[];
    supporterLinks: unknown[];
    history: LeaderHistoryItem[];
  } | null>(null);

  // Form states for modals
  const [appointSupporterId, setAppointSupporterId] = useState("");
  const [appointLevel, setAppointLevel] = useState<"SANCTUARY_LEAD" | "AREA_COORDINATOR" | "SUB_LEADER">("AREA_COORDINATOR");
  const [appointParentId, setAppointParentId] = useState("");
  const [appointNotes, setAppointNotes] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Reassign form state
  const [reassignTargetParentId, setReassignTargetParentId] = useState("");
  const [reassignReason, setReassignReason] = useState("");

  // Status form state
  const [statusTargetStatus, setStatusTargetStatus] = useState<"ACTIVE" | "SUSPENDED" | "RETIRED">("ACTIVE");
  const [statusReason, setStatusReason] = useState("");
  const [statusConfirmOpen, setStatusConfirmOpen] = useState(false);

  // Assign Devotee form state
  const [assignTargetSupporterId, setAssignTargetSupporterId] = useState("");
  const [assignRelationType, setAssignRelationType] = useState<"SPIRITUAL_MENTOR" | "SEVA_COORDINATOR" | "REGIONAL_CONTACT">("SPIRITUAL_MENTOR");
  const [assignIsPrimary, setAssignIsPrimary] = useState(true);
  const [assignNotes, setAssignNotes] = useState("");

  // Devotee Search & Filter
  const [search, setSearch] = useState("");
  const [selectedInterest, setSelectedInterest] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [annaprasadamOnlyFilter, setAnnaprasadamOnlyFilter] = useState(false);

  // B11 Add Seva Category
  const [addCategoryModalOpen, setAddCategoryModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");

  // B13 Dynamic causes for Offline Offering
  const [interestCauses, setInterestCauses] = useState<{ id: string; displayName: string }[]>([]);

  // B14 Expense Ledger
  const [expenses, setExpenses] = useState<
    {
      id: string;
      title: string;
      category: string;
      amountPaise: number;
      expenseDate: string;
      paidTo: string | null;
      paymentMethod: string | null;
      reference: string | null;
      billUrl: string | null;
      notes: string | null;
      status: "PENDING" | "APPROVED" | "REJECTED";
    }[]
  >([]);
  const [expenseSummary, setExpenseSummary] = useState({ totalApprovedPaise: 0, totalPendingPaise: 0, totalRejectedPaise: 0 });
  const [addExpenseModalOpen, setAddExpenseModalOpen] = useState(false);
  const [expTitle, setExpTitle] = useState("");
  const [expCategory, setExpCategory] = useState("ANNADANAM");
  const [expAmountRupees, setExpAmountRupees] = useState("");
  const [expDate, setExpDate] = useState("");
  const [expPaidTo, setExpPaidTo] = useState("");
  const [expMethod, setExpMethod] = useState("BANK_TRANSFER");
  const [expRef, setExpRef] = useState("");
  const [expBillUrl, setExpBillUrl] = useState("");
  const [expNotes, setExpNotes] = useState("");

  // B15 Reconciliation
  const [reconciliation, setReconciliation] = useState<{
    grossDonationsPaise: number;
    donationsCount: number;
    totalRefundsPaise: number;
    refundsCount: number;
    netDonationsPaise: number;
    approvedExpensesPaise: number;
    approvedExpensesCount: number;
    pendingExpensesPaise: number;
    pendingExpensesCount: number;
    netBalancePaise: number;
  } | null>(null);

  // B17 Sessions & Login Attempts
  const [sessionsList, setSessionsList] = useState<
    {
      id: string;
      userId: string;
      userEmail: string | null;
      userPhone: string | null;
      roles: string[];
      ipAddress: string | null;
      userAgent: string | null;
      expiresAt: string;
      revokedAt: string | null;
      createdAt: string;
      isActive: boolean;
    }[]
  >([]);
  const [loginAttempts, setLoginAttempts] = useState<
    {
      id: string;
      identifier: string;
      authType: string;
      success: boolean;
      ipAddress: string | null;
      failureReason: string | null;
      createdAt: string;
    }[]
  >([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

  // B18 Admin Forgot Password
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotStep, setForgotStep] = useState<"email" | "reset">("email");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotFlowId, setForgotFlowId] = useState("");
  const [forgotChallengeId, setForgotChallengeId] = useState("");
  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotNewPass, setForgotNewPass] = useState("");
  const [forgotDevOtp, setForgotDevOtp] = useState<string | null>(null);
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);
  const [inspectingDevotee, setInspectingDevotee] = useState<SupporterItem | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Audit Search & Filter & Modal
  const [auditSearch, setAuditSearch] = useState("");
  const [selectedActionFilter, setSelectedActionFilter] = useState("");
  const [inspectingAuditLog, setInspectingAuditLog] = useState<AuditLogItem | null>(null);

  // Financials & Donations State
  const [donations, setDonations] = useState<AdminDonationItem[]>([]);
  const [donationStats, setDonationStats] = useState<DonationFinancialStats | null>(null);
  const [referralCodes, setReferralCodes] = useState<ReferralCodeItem[]>([]);
  const [donorClaims, setDonorClaims] = useState<DonorClaimItem[]>([]);
  const [donationsLoading, setDonationsLoading] = useState(false);
  const [donationsSearch, setDonationsSearch] = useState("");
  const [donationsPurposeFilter, setDonationsPurposeFilter] = useState("");
  const [donationsStatusFilter, setDonationsStatusFilter] = useState("");
  const [donationsFromDate, setDonationsFromDate] = useState("");
  const [donationsToDate, setDonationsToDate] = useState("");
  const [donationsSubTab, setDonationsSubTab] = useState<"ledger" | "referrals" | "purposes" | "claims">("ledger");

  // Ledger & CA Report State
  const [ledgerData, setLedgerData] = useState<{
    currentFy: string;
    entries: {
      id: string;
      entryType: string;
      amountPaisa: string;
      cause: string;
      reference: string | null;
      gatewayPaymentId: string | null;
      notes: string | null;
      createdAt: string;
      createdBy?: { email: string | null } | null;
    }[];
    causeSummary: {
      cause: string;
      collectedPaisa: string;
      refundedPaisa: string;
      spentPaisa: string;
      reversalPaisa: string;
      balancePaisa: string;
    }[];
    leaderCollectionReport: { code: string; leaderName: string; count: number; totalPaisa: string }[];
    razorpayReconciliation: {
      gatewaySuccessCount: number;
      gatewaySuccessTotalPaisa: string;
      ledgerCount: number;
      ledgerTotalPaisa: string;
      mismatchPaisa: string;
      mismatchFlag: boolean;
    };
  } | null>(null);
  const [ledgerMonthFilter, setLedgerMonthFilter] = useState("");
  const [ledgerFyFilter, setLedgerFyFilter] = useState("");

  // Modals for Financials
  const [offlineModalOpen, setOfflineModalOpen] = useState(false);
  const [offlineAmount, setOfflineAmount] = useState("");
  const [offlineLegalName, setOfflineLegalName] = useState("");
  const [offlinePhone, setOfflinePhone] = useState("");
  const [offlineEmail, setOfflineEmail] = useState("");
  const [offlinePurpose, setOfflinePurpose] = useState("ANNADANAM");
  const [offlinePaymentMethod, setOfflinePaymentMethod] = useState("CASH");
  const [offlineReference, setOfflineReference] = useState("");
  const [offlineNotes, setOfflineNotes] = useState("");

  const [refundModalDonation, setRefundModalDonation] = useState<AdminDonationItem | null>(null);
  const [refundAmountRupees, setRefundAmountRupees] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const [createReferralModalOpen, setCreateReferralModalOpen] = useState(false);
  const [refLeaderId, setRefLeaderId] = useState("");
  const [refCustomCode, setRefCustomCode] = useState("");
  const [refMaxUses, setRefMaxUses] = useState("");

  const [receiptModalDonation, setReceiptModalDonation] = useState<AdminDonationItem | null>(null);

  // 1. Fetch Stats & Check Auth
  const loadDashboardData = useCallback(async () => {
    try {
      setRefreshing(true);

      // Verify Session
      const sessionRes = await fetch("/api/auth/session?scope=admin", { cache: "no-store" });
      const sessionData = await sessionRes.json();

      if (!sessionData.authenticated) {
        setError("AUTHENTICATION_REQUIRED");
        return;
      }

      const roles = sessionData.user?.roles || sessionData.session?.roles || [];
      if (!roles.includes("ADMIN")) {
        const identifier =
          sessionData.user?.email ||
          sessionData.user?.phoneE164 ||
          sessionData.session?.phoneE164 ||
          "";
        setAdminRoles(roles);
        setError(`ROLE_RESTRICTED:${identifier}`);
        return;
      }

      setAdminPhone(
        sessionData.user?.email ||
          sessionData.user?.phoneE164 ||
          sessionData.session?.phoneE164 ||
          "Administrator"
      );
      setAdminRoles(roles);

      // Fetch Metrics
      const statsRes = await fetch("/api/admin/stats", { cache: "no-store" });
      const statsData = await statsRes.json();
      if (statsData.success) {
        setStats(statsData.metrics);
      }

      // Fetch Devotee Directory
      let suppUrl = "/api/admin/supporters?limit=100";
      if (roleFilter) suppUrl += `&role=${encodeURIComponent(roleFilter)}`;
      const suppRes = await fetch(suppUrl, { cache: "no-store" });
      const suppData = await suppRes.json();
      if (suppData.success) {
        setSupporters(suppData.supporters || []);
      }

      // Fetch Leadership Data (Flat & Tree)
      const [leadersRes, treeRes] = await Promise.all([
        fetch("/api/admin/leaders", { cache: "no-store" }),
        fetch("/api/admin/leaders?tree=true", { cache: "no-store" }),
      ]);
      const leadersData = await leadersRes.json();
      const treeData = await treeRes.json();

      if (leadersData.success) {
        setLeaders(leadersData.leaders || []);
      }
      if (treeData.success) {
        setLeaderTree(treeData.tree || []);
      }

      // Fetch Audit Logs with parameters
      let auditUrl = "/api/admin/audit?limit=50";
      if (auditSearch.trim()) auditUrl += `&search=${encodeURIComponent(auditSearch.trim())}`;
      if (selectedActionFilter) auditUrl += `&action=${encodeURIComponent(selectedActionFilter)}`;

      const auditRes = await fetch(auditUrl);
      const auditData = await auditRes.json();
      if (auditData.success) {
        setAuditLogs(auditData.logs || []);
        if (auditData.availableActions) {
          setAvailableActions(auditData.availableActions);
        }
      }

      // Fetch Financials, Referrals, and Claims
      let donationsUrl = "/api/admin/donations?limit=100";
      if (donationsSearch.trim()) donationsUrl += `&search=${encodeURIComponent(donationsSearch.trim())}`;
      if (donationsPurposeFilter) donationsUrl += `&purpose=${encodeURIComponent(donationsPurposeFilter)}`;
      if (donationsStatusFilter) donationsUrl += `&status=${encodeURIComponent(donationsStatusFilter)}`;
      if (donationsFromDate) donationsUrl += `&from=${encodeURIComponent(donationsFromDate)}`;
      if (donationsToDate) donationsUrl += `&to=${encodeURIComponent(donationsToDate)}`;

      const [donationsRes, referralsRes, claimsRes] = await Promise.all([
        fetch(donationsUrl),
        fetch("/api/admin/referrals"),
        fetch("/api/donations/claims"),
      ]);

      const [donationsData, referralsData, claimsData] = await Promise.all([
        donationsRes.json(),
        referralsRes.json(),
        claimsRes.json(),
      ]);

      if (donationsData.success) {
        setDonations(donationsData.donations || []);
        setDonationStats(donationsData.stats || donationsData.metrics || null);
      }
      if (referralsData.success) {
        setReferralCodes(referralsData.referralCodes || referralsData.referrals || []);
      }
      if (claimsData.success) {
        setDonorClaims(claimsData.claims || []);
      }

      // Fetch Interests, Expenses, Reconciliation, Ledger & Security Sessions
      let ledgerUrl = "/api/admin/ledger";
      const ledgerParams = new URLSearchParams();
      if (ledgerMonthFilter) ledgerParams.set("month", ledgerMonthFilter);
      else if (ledgerFyFilter) ledgerParams.set("fy", ledgerFyFilter);
      if (ledgerParams.toString()) ledgerUrl += `?${ledgerParams.toString()}`;

      const [intRes, expRes, recRes, secRes, ledgerRes] = await Promise.all([
        fetch("/api/interests", { cache: "no-store" }),
        fetch("/api/admin/expenses", { cache: "no-store" }),
        fetch("/api/admin/reconciliation", { cache: "no-store" }),
        fetch("/api/admin/security/sessions", { cache: "no-store" }),
        fetch(ledgerUrl, { cache: "no-store" }),
      ]);
      const [intData, expData, recData, secData, ledgerJson] = await Promise.all([
        intRes.json(),
        expRes.json(),
        recRes.json(),
        secRes.json(),
        ledgerRes.json(),
      ]);
      if (intData.success && Array.isArray(intData.categories)) {
        setInterestCauses(intData.categories);
      }
      if (expData.success) {
        setExpenses(expData.expenses || []);
        if (expData.summary) setExpenseSummary(expData.summary);
      }
      if (recData.success && recData.reconciliation) {
        setReconciliation(recData.reconciliation);
      }
      if (secData.success) {
        setSessionsList(secData.sessions || []);
        setLoginAttempts(secData.loginAttempts || []);
        setCurrentSessionId(secData.currentSessionId || null);
      }
      if (ledgerJson.success) {
        setLedgerData(ledgerJson);
      }

      setError(null);
    } catch {
      setError("Failed to connect to Gurusthan administrative database.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [auditSearch, selectedActionFilter, donationsSearch, donationsPurposeFilter, donationsStatusFilter, donationsFromDate, donationsToDate, ledgerMonthFilter, ledgerFyFilter, roleFilter]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // Handle Leader Actions
  const handleAppointLeader = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appointSupporterId) return;

    try {
      setActionLoading(true);
      setActionError(null);
      const res = await fetch("/api/admin/leaders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supporterId: appointSupporterId,
          leadershipLevel: appointLevel,
          status: "ACTIVE",
          parentLeaderId: appointParentId || null,
          approvalNotes: appointNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || "Failed to appoint leader.");
        return;
      }

      setAppointModalOpen(false);
      setAppointSupporterId("");
      setAppointNotes("");
      loadDashboardData();
    } catch {
      setActionError("Network error while appointing leader.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReassignParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reassignModalLeader) return;

    try {
      setActionLoading(true);
      setActionError(null);
      const res = await fetch(`/api/admin/leaders/${reassignModalLeader.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parentLeaderId: reassignTargetParentId || null,
          reason: reassignReason || "Hierarchy reporting reassignment",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || "Failed to reassign parent leader.");
        return;
      }

      setReassignModalLeader(null);
      setReassignReason("");
      loadDashboardData();
    } catch {
      setActionError("Network error during hierarchy reassignment.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusModalLeader) return;

    try {
      setActionLoading(true);
      setActionError(null);
      const res = await fetch(`/api/admin/leaders/${statusModalLeader.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: statusTargetStatus,
          reason: statusReason || `Status updated to ${statusTargetStatus}`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || "Failed to update leader status.");
        return;
      }

      setStatusModalLeader(null);
      setStatusConfirmOpen(false);
      setStatusReason("");
      await loadDashboardData();
    } catch {
      setActionError("Network error during status change.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleAssignDevotee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignDevoteeLeader || !assignTargetSupporterId) return;

    try {
      setActionLoading(true);
      setActionError(null);
      const res = await fetch("/api/admin/relationships", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supporterId: assignTargetSupporterId,
          leaderNodeId: assignDevoteeLeader.id,
          relationshipType: assignRelationType,
          isPrimary: assignIsPrimary,
          notes: assignNotes || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || "Failed to establish devotee-leader relationship.");
        return;
      }

      setAssignDevoteeLeader(null);
      setAssignTargetSupporterId("");
      setAssignNotes("");
      loadDashboardData();
    } catch {
      setActionError("Network error while assigning devotee.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleInspectLeader = async (leaderId: string) => {
    try {
      const res = await fetch(`/api/admin/leaders/${leaderId}`);
      const data = await res.json();
      if (data.success && data.leader) {
        setInspectingLeaderNode({
          leader: data.leader,
          childLeaders: data.leader.childLeaders || [],
          supporterLinks: data.leader.supporterLinks || [],
          history: data.leader.historyEvents || [],
        });
      }
    } catch (err) {
      console.error("Failed to fetch leader details", err);
    }
  };

  // Filtered leaders for table view
  const filteredLeaders = leaders.filter((l) => {
    const term = leaderSearch.toLowerCase().trim();
    const matchesSearch =
      !term ||
      l.supporter.displayName.toLowerCase().includes(term) ||
      l.supporter.contactPhoneE164.includes(term) ||
      (l.supporter.city && l.supporter.city.toLowerCase().includes(term));

    const matchesLevel = !leaderLevelFilter || l.leadershipLevel === leaderLevelFilter;
    const matchesStatus = !leaderStatusFilter || l.status === leaderStatusFilter;

    return matchesSearch && matchesLevel && matchesStatus;
  });

  // Handle Search & Filter for Devotees
  const filteredSupporters = supporters.filter((item) => {
    const term = search.toLowerCase().trim();
    const matchesSearch =
      !term ||
      item.displayName.toLowerCase().includes(term) ||
      item.contactPhoneE164.includes(term) ||
      (item.city && item.city.toLowerCase().includes(term)) ||
      (item.contactEmail && item.contactEmail.toLowerCase().includes(term));

    const matchesCategory =
      !selectedInterest || item.interests.some((i) => i.interestId === selectedInterest);

    const matchesAnnaprasadam =
      !annaprasadamOnlyFilter || isWillingAnnaprasadam1L(item.consents);

    return matchesSearch && matchesCategory && matchesAnnaprasadam;
  });

  const handleLogout = async () => {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "admin" }),
    });
    setAdminRoles([]);
    setError("AUTHENTICATION_REQUIRED");
  };

  const handleExportCSV = () => {
    if (!filteredSupporters.length) return;
    const headers = [
      "Supporter ID",
      "Display Name",
      "Mobile Phone",
      "Email",
      "City",
      "State",
      "Postal Code",
      "Country",
      "Language",
      "Interested In",
      "1L Annaprasadam Willing",
      "Referred By Name",
      "Referred By Phone",
      "Seva Disciplines",
      "Consents Count",
      "Registered Date"
    ];
    const rows = filteredSupporters.map((s) => [
      `"${s.id}"`,
      `"${s.displayName}"`,
      `"${s.contactPhoneE164}"`,
      `"${s.contactEmail || ""}"`,
      `"${s.city || ""}"`,
      `"${s.stateProvince || ""}"`,
      `"${s.postalCode || ""}"`,
      `"${s.country || "India"}"`,
      `"${s.preferredLanguage || "en"}"`,
      `"${extractInterestedIn(s.consents) || ""}"`,
      `"${isWillingAnnaprasadam1L(s.consents) ? "Yes" : "No"}"`,
      `"${extractReferralDetails(s.consents).name || ""}"`,
      `"${extractReferralDetails(s.consents).phone || ""}"`,
      `"${s.interests.map((i) => i.category.displayName).join("; ")}"`,
      `"${s.consents?.length || 0}"`,
      `"${new Date(s.createdAt).toISOString()}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute(
      "download",
      `gurusthan_devotees_export_${new Date().toISOString().split("T")[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleRecordOfflineDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountVal = parseFloat(offlineAmount);
    if (isNaN(amountVal) || amountVal <= 0) {
      setActionError("Please enter a valid offline donation amount in INR.");
      return;
    }
    if (!offlineLegalName.trim() || !offlinePhone.trim()) {
      setActionError("Devotee name and phone are required.");
      return;
    }

    try {
      setActionLoading(true);
      setActionError(null);
      const res = await fetch("/api/admin/donations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountRupees: amountVal,
          purpose: offlinePurpose,
          paymentMethod: offlinePaymentMethod,
          legalName: offlineLegalName.trim(),
          phone: offlinePhone.trim(),
          email: offlineEmail.trim() || undefined,
          externalReference: offlineReference.trim() || undefined,
          notes: offlineNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || "Failed to record offline donation.");
        return;
      }

      setOfflineModalOpen(false);
      setOfflineAmount("");
      setOfflineLegalName("");
      setOfflinePhone("");
      setOfflineEmail("");
      setOfflineReference("");
      setOfflineNotes("");
      loadDashboardData();
    } catch {
      setActionError("Network error while recording offline donation.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleIssueRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundModalDonation) return;
    const amountVal = parseFloat(refundAmountRupees);
    if (isNaN(amountVal) || amountVal <= 0) {
      setActionError("Please enter a valid refund amount in INR.");
      return;
    }
    const maxRefundable = (refundModalDonation.amountPaisa - refundModalDonation.totalRefundedPaisa) / 100;
    if (amountVal > maxRefundable) {
      setActionError(`Refund amount cannot exceed remaining balance of ₹${maxRefundable.toLocaleString("en-IN")}.`);
      return;
    }

    try {
      setActionLoading(true);
      setActionError(null);
      const res = await fetch(`/api/admin/donations/${refundModalDonation.id}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          refundAmountRupees: amountVal,
          reason: refundReason.trim() || "Devotee requested refund",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || "Failed to process refund.");
        return;
      }

      setRefundModalDonation(null);
      setRefundAmountRupees("");
      setRefundReason("");
      loadDashboardData();
    } catch {
      setActionError("Network error while processing refund.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateReferralCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refLeaderId) {
      setActionError("Please select a leader for referral attribution.");
      return;
    }

    try {
      setActionLoading(true);
      setActionError(null);
      const res = await fetch("/api/admin/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leaderId: refLeaderId,
          code: refCustomCode.trim() ? refCustomCode.trim().toUpperCase() : undefined,
          maxUses: refMaxUses.trim() ? parseInt(refMaxUses, 10) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || "Failed to create referral code.");
        return;
      }

      setCreateReferralModalOpen(false);
      setRefLeaderId("");
      setRefCustomCode("");
      setRefMaxUses("");
      loadDashboardData();
    } catch {
      setActionError("Network error while creating referral code.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleReferralCode = async (codeId: string, currentActive: boolean) => {
    try {
      const res = await fetch("/api/admin/referrals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: codeId,
          isActive: !currentActive,
        }),
      });
      const data = await res.json();
      if (data.success) {
        loadDashboardData();
      }
    } catch (err) {
      console.error("Failed to toggle referral code", err);
    }
  };

  const handleResolveClaim = async (claimId: string, resolutionStatus: "APPROVED" | "REJECTED") => {
    try {
      const reviewNotes = resolutionStatus === "APPROVED" ? "Approved by sanctuary administrator" : "Declined verification";
      const res = await fetch(`/api/admin/donations/claims/${claimId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: resolutionStatus,
          reviewNotes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        loadDashboardData();
      }
    } catch (err) {
      console.error("Failed to resolve claim", err);
    }
  };

  const handleExportDonationsCSV = () => {
    const headers = [
      "Receipt Number",
      "Devotee Legal Name",
      "Contact Phone",
      "Seva Purpose",
      "Amount (INR)",
      "Payment Mode",
      "Status",
      "Referral Attributed",
      "Refunded (INR)",
      "Offering Date",
    ];
    const rows = donations.map((d) => [
      `"${d.receiptNumber || ""}"`,
      `"${(d.donorName || "").replace(/"/g, '""')}"`,
      `"${d.contactPhone || ""}"`,
      `"${d.purpose || ""}"`,
      (Number(d.amountPaisa || 0) / 100).toFixed(2),
      `"${d.paymentMethod || ""}"`,
      `"${d.settlementStatus || ""}"`,
      `"${d.referralCode || "DIRECT"}"`,
      (Number(d.totalRefundedPaisa || 0) / 100).toFixed(2),
      `"${new Date(d.createdAt).toISOString()}"`,
    ]);

    const csv = [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gurusthan_seva_offerings_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportLedgerCSV = () => {
    const entries = ledgerData?.entries || [];
    const headers = ["Ledger Entry ID", "Type", "Cause", "Amount (INR)", "Reference", "Gateway Payment ID", "Notes", "Actor", "Timestamp"];
    const rows = entries.map((e) => [
      `"${e.id}"`,
      `"${e.entryType}"`,
      `"${e.cause}"`,
      (Number(e.amountPaisa || 0) / 100).toFixed(2),
      `"${(e.reference || "").replace(/"/g, '""')}"`,
      `"${e.gatewayPaymentId || ""}"`,
      `"${(e.notes || "").replace(/"/g, '""')}"`,
      `"${e.createdBy?.email || "System"}"`,
      `"${new Date(e.createdAt).toISOString()}"`,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gurusthan_ca_ledger_${ledgerMonthFilter || ledgerFyFilter || "all"}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleLedgerReversal = async (entryId: string) => {
    const reason = window.prompt("Enter reversal justification (append-only reversal):");
    if (!reason || !reason.trim()) return;
    try {
      setActionLoading(true);
      const res = await fetch("/api/admin/ledger/reversal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryId, reason: reason.trim() }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        alert(json.error || "Failed to append reversal.");
        return;
      }
      await loadDashboardData();
    } finally {
      setActionLoading(false);
    }
  };

  // B11: Add Seva Category
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      setActionLoading(true);
      setActionError(null);
      const res = await fetch("/api/admin/interests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName: newCatName.trim(), description: newCatDesc.trim() || undefined }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || "Failed to add category.");
        return;
      }
      setAddCategoryModalOpen(false);
      setNewCatName("");
      setNewCatDesc("");
      await loadDashboardData();
    } catch {
      setActionError("Network error while creating category.");
    } finally {
      setActionLoading(false);
    }
  };

  // B14: Create Expense (paise integer)
  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const rupees = parseFloat(expAmountRupees);
    if (!expTitle.trim() || isNaN(rupees) || rupees <= 0) {
      setActionError("Valid title and positive amount are required.");
      return;
    }
    const amountPaise = Math.round(rupees * 100);
    try {
      setActionLoading(true);
      setActionError(null);
      const res = await fetch("/api/admin/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: expTitle.trim(),
          category: expCategory,
          amountPaise,
          expenseDate: expDate || undefined,
          paidTo: expPaidTo.trim() || undefined,
          paymentMethod: expMethod,
          reference: expRef.trim() || undefined,
          billUrl: expBillUrl.trim() || undefined,
          notes: expNotes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setActionError(data.error || "Failed to record expense.");
        return;
      }
      setAddExpenseModalOpen(false);
      setExpTitle("");
      setExpAmountRupees("");
      setExpDate("");
      setExpPaidTo("");
      setExpRef("");
      setExpBillUrl("");
      setExpNotes("");
      await loadDashboardData();
    } catch {
      setActionError("Network error while recording expense.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleExpenseDecision = async (id: string, status: "APPROVED" | "REJECTED") => {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/admin/expenses/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) await loadDashboardData();
    } finally {
      setActionLoading(false);
    }
  };

  // B17: Revoke Session
  const handleRevokeSession = async (sessionId: string) => {
    try {
      setActionLoading(true);
      const res = await fetch(`/api/admin/security/sessions/${sessionId}/revoke`, { method: "POST" });
      if (res.ok) await loadDashboardData();
    } finally {
      setActionLoading(false);
    }
  };

  // B18: Admin Forgot Password
  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    setForgotMsg(null);
    try {
      const res = await fetch("/api/auth/admin/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setLoginError(data.error || "Failed to initiate password reset.");
        return;
      }
      setForgotFlowId(data.sessionFlowId || "");
      setForgotChallengeId(data.challengeId || "");
      setForgotDevOtp(data.devOtp || null);
      setForgotStep("reset");
      setForgotMsg(data.message);
    } catch {
      setLoginError("Network error during password reset request.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginLoading(true);
    setLoginError(null);
    setForgotMsg(null);
    try {
      const res = await fetch("/api/auth/admin/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: forgotEmail.trim(),
          sessionFlowId: forgotFlowId,
          challengeId: forgotChallengeId,
          otpCode: forgotOtp.trim(),
          newPassword: forgotNewPass,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setLoginError(data.error || "Password reset failed.");
        return;
      }
      setForgotMode(false);
      setForgotStep("email");
      setForgotOtp("");
      setForgotNewPass("");
      setForgotDevOtp(null);
      setForgotMsg("Password updated. Please sign in with your new password.");
    } catch {
      setLoginError("Network error during password reset.");
    } finally {
      setLoginLoading(false);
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
            <p className="text-xs font-sans tracking-widest text-[#947228] mt-1">
              Loading Administrative Portal...
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    const isUnauth = error === "AUTHENTICATION_REQUIRED";
    const isRoleRestricted = error.startsWith("ROLE_RESTRICTED");
    const currentIdentifier = isRoleRestricted ? error.split(":").slice(1).join(":") : "";
    const isLeaderUser = adminRoles.includes("LEAD");

    const handleAdminLoginSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoginError(null);
      setLoginLoading(true);
      try {
        const res = await fetch("/api/auth/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: loginEmail.trim(),
            password: loginPassword,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          setLoginError(data.error || "Invalid administrator credentials.");
          return;
        }
        setLoginPassword("");
        setError(null);
        setLoading(true);
        await loadDashboardData();
      } catch {
        setLoginError("Network error while signing in.");
      } finally {
        setLoginLoading(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#FBF8F3] text-[#231812] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E5DFD3] rounded-lg p-8 shadow-sacred space-y-6">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-full bg-[#FAF7F2] border border-[#EADDC7] flex items-center justify-center mx-auto text-[#947228]">
              {isUnauth ? <Lock className="w-7 h-7" /> : <ShieldAlert className="w-8 h-8" />}
            </div>
            <h2 className="text-xl font-serif text-[#231812]">
              {isUnauth
                ? "Sanctuary Administrator Sign-In"
                : "Administrator Privileges Required"}
            </h2>
            <p className="text-xs text-[#5A4B41] font-sans leading-relaxed">
              {isUnauth ? (
                "Sign in with your dedicated Administrator email and password to manage registered users, leadership trees, events, and finances."
              ) : isRoleRestricted ? (
                <span>
                  You are currently signed in as <strong className="font-mono text-[#231812]">{currentIdentifier}</strong>. Only accounts with the <span className="font-semibold text-[#231812]">ADMIN</span> role can access this portal.
                </span>
              ) : (
                error
              )}
            </p>
          </div>

          {isUnauth ? (
            forgotMode ? (
              forgotStep === "email" ? (
                <form onSubmit={handleForgotRequest} className="space-y-4 font-sans text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#231812]">Reset Administrator Password</span>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(false);
                        setLoginError(null);
                      }}
                      className="text-[11px] text-[#947228] hover:underline"
                    >
                      Back to Sign In
                    </button>
                  </div>
                  {loginError && (
                    <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-800">{loginError}</div>
                  )}
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5A4B41] mb-1.5">
                      Administrator Email
                    </label>
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="admin@gurusthan.org"
                      className="w-full px-3.5 py-2.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-sm text-[#231812] focus:outline-none focus:ring-2 focus:ring-[#C5A15A]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="w-full py-2.5 px-4 rounded bg-[#231812] text-[#FBF8F3] text-xs uppercase tracking-widest font-semibold hover:bg-[#3D2C22] transition disabled:opacity-50"
                  >
                    {loginLoading ? "Sending Code..." : "Send Reset Verification Code"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4 font-sans text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#231812]">Enter Verification Code</span>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(false);
                        setForgotStep("email");
                      }}
                      className="text-[11px] text-[#947228] hover:underline"
                    >
                      Cancel
                    </button>
                  </div>
                  {loginError && (
                    <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-800">{loginError}</div>
                  )}
                  {forgotMsg && <p className="text-xs text-emerald-700 bg-emerald-50 p-2.5 rounded border border-emerald-200">{forgotMsg}</p>}
                  {forgotDevOtp && (
                    <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-mono flex items-center justify-between">
                      <span>Dev Code: <strong>{forgotDevOtp}</strong></span>
                      <button
                        type="button"
                        onClick={() => setForgotOtp(forgotDevOtp)}
                        className="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-sans font-semibold"
                      >
                        Auto-Fill
                      </button>
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    value={forgotOtp}
                    onChange={(e) => setForgotOtp(e.target.value)}
                    placeholder="6-digit reset code"
                    className="w-full px-3.5 py-2.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-sm font-mono text-center tracking-widest"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={forgotNewPass}
                    onChange={(e) => setForgotNewPass(e.target.value)}
                    placeholder="New password (min 8 chars)"
                    className="w-full px-3.5 py-2.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-sm"
                  />
                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="w-full py-2.5 px-4 rounded bg-[#231812] text-[#FBF8F3] text-xs uppercase tracking-widest font-semibold hover:bg-[#3D2C22] transition disabled:opacity-50"
                  >
                    {loginLoading ? "Resetting..." : "Update Administrator Password"}
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={handleAdminLoginSubmit} className="space-y-4 font-sans text-left">
                {loginError && (
                  <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-800">
                    {loginError}
                  </div>
                )}
                {forgotMsg && <p className="text-xs text-emerald-700 bg-emerald-50 p-2.5 rounded border border-emerald-200">{forgotMsg}</p>}
                <div>
                  <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5A4B41] mb-1.5">
                    Administrator Email
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="admin@gurusthan.org"
                    className="w-full px-3.5 py-2.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-sm text-[#231812] focus:outline-none focus:ring-2 focus:ring-[#C5A15A]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#5A4B41]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotMode(true);
                        setForgotEmail(loginEmail);
                        setLoginError(null);
                      }}
                      className="text-[11px] text-[#947228] hover:underline font-medium"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter administrator password"
                    className="w-full px-3.5 py-2.5 rounded border border-[#DFD3C3] bg-[#FAF7F2] text-sm text-[#231812] focus:outline-none focus:ring-2 focus:ring-[#C5A15A]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full py-2.5 px-4 rounded bg-[#231812] text-[#FBF8F3] text-xs uppercase tracking-widest font-semibold hover:bg-[#3D2C22] transition shadow-sm disabled:opacity-50"
                >
                  {loginLoading ? "Verifying..." : "Sign In to Admin Portal"}
                </button>
              </form>
            )
          ) : (
            <div className="pt-2 flex flex-col gap-3 font-sans text-center">
              <button
                onClick={async () => {
                  await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "admin" }),
    });
                  setAdminRoles([]);
                  setError("AUTHENTICATION_REQUIRED");
                }}
                className="w-full py-2.5 px-4 rounded bg-[#231812] text-[#FBF8F3] text-xs uppercase tracking-widest font-semibold hover:bg-[#3D2C22] transition shadow-sm"
              >
                Switch to Administrator Login
              </button>
              {isLeaderUser && (
                <Link
                  href="/connect/leader"
                  className="w-full py-2.5 px-4 rounded bg-[#C5A15A] text-white text-xs uppercase tracking-widest font-semibold hover:bg-[#B38E46] transition"
                >
                  Open Leader Network Panel
                </Link>
              )}
              {isRoleRestricted && (
                <Link
                  href="/connect/profile"
                  className="w-full py-2.5 px-4 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[#231812] text-xs uppercase tracking-widest font-semibold hover:bg-[#F2ECE1] transition"
                >
                  Go to My Profile
                </Link>
              )}
            </div>
          )}

          <div className="pt-2 border-t border-[#EAE4D9] flex flex-col gap-2 text-center text-xs font-sans">
            <Link
              href="/connect/leader"
              className="text-[#947228] hover:underline font-medium"
            >
              Appointed Leader? Open Leader Panel →
            </Link>
            <Link
              href="/"
              className="text-[#735D4F] hover:text-[#947228] transition"
            >
              ← Return to Main Sanctuary Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Recursive Tree Node Renderer
  const renderTreeNode = (node: LeaderTreeNode, depth: number = 0) => {
    return (
      <div key={node.id} className="relative space-y-3">
        <div
          className={`p-4 rounded-lg bg-white border border-[#E5DFD3] shadow-sm hover:border-[#C5A15A] transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            depth > 0 ? "ml-6 sm:ml-10 border-l-4 border-l-[#C5A15A]" : ""
          }`}
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[9px] uppercase px-2 py-0.5 rounded font-mono font-bold tracking-wider ${
                  node.leadershipLevel === "SANCTUARY_LEAD"
                    ? "bg-[#F5E6CA] text-[#7A5B20] border border-[#C5A15A]"
                    : node.leadershipLevel === "AREA_COORDINATOR"
                    ? "bg-[#EAE2D5] text-[#5C4518] border border-[#DFD3C3]"
                    : "bg-[#F3EDE2] text-[#735D4F] border border-[#E0D7C7]"
                }`}
              >
                {node.leadershipLevel === "SANCTUARY_LEAD" && !node.parentLeaderId ? "Leader" : "Sub-Leader"}
              </span>
              <span
                className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-bold ${
                  node.status === "ACTIVE"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                    : node.status === "SUSPENDED"
                    ? "bg-amber-50 text-amber-800 border border-amber-300"
                    : "bg-slate-100 text-slate-700 border border-slate-300"
                }`}
              >
                {node.status}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <h4 className="font-semibold text-sm text-[#231812] truncate">
                {node.supporter.displayName}
              </h4>
              <span className="text-xs font-mono text-[#5A4B41]">
                {node.supporter.contactPhoneE164}
              </span>
              {node.supporter.city && (
                <span className="text-[11px] text-[#947228] font-sans">
                  • {node.supporter.city}
                </span>
              )}
            </div>

            <div className="flex items-center gap-4 text-[11px] text-[#735D4F] font-sans">
              <span>Direct Supporters: <strong className="text-[#231812]">{node.directSupporterCount}</strong></span>
              <span>Total Tree Supporters: <strong className="text-[#947228]">{node.totalSubtreeSupportersCount}</strong></span>
              {node.children.length > 0 && (
                <span>Sub-Leaders: <strong className="text-[#231812]">{node.children.length}</strong></span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              onClick={() => handleInspectLeader(node.id)}
              className="px-2.5 py-1.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[11px] font-semibold text-[#231812] hover:bg-[#231812] hover:text-[#FBF8F3] transition"
              title="Inspect Leader Profile & Network"
            >
              <Eye className="w-3.5 h-3.5 inline mr-1" />
              <span>Inspect</span>
            </button>
            <button
              onClick={() => {
                setAssignDevoteeLeader(node);
                setActionError(null);
              }}
              className="px-2.5 py-1.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[11px] font-semibold text-[#231812] hover:bg-[#231812] hover:text-[#FBF8F3] transition"
              title="Assign Supporter"
            >
              <HeartHandshake className="w-3.5 h-3.5 inline mr-1 text-[#947228]" />
              <span>Assign Supporter</span>
            </button>
            <button
              onClick={() => {
                setReassignModalLeader(node);
                setReassignTargetParentId(node.parentLeaderId || "");
                setActionError(null);
              }}
              className="px-2.5 py-1.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[11px] font-semibold text-[#231812] hover:bg-[#231812] hover:text-[#FBF8F3] transition"
              title="Reassign Reporting Parent"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 inline mr-1 text-[#947228]" />
              <span>Reassign</span>
            </button>
            <button
              onClick={() => {
                setStatusModalLeader(node);
                setStatusTargetStatus(
                  (node.status === "SUSPENDED" || node.status === "RETIRED" ? node.status : "ACTIVE") as
                    | "ACTIVE"
                    | "SUSPENDED"
                    | "RETIRED"
                );
                setStatusConfirmOpen(false);
                setStatusReason("");
                setActionError(null);
              }}
              className="px-2.5 py-1.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[11px] font-semibold text-[#231812] hover:bg-[#231812] hover:text-[#FBF8F3] transition"
              title="Update Leadership Status"
            >
              <span>Status</span>
            </button>
          </div>
        </div>

        {/* Assigned Supporters under this Leader */}
        {node.supporterLinks && node.supporterLinks.length > 0 && (
          <div className={`space-y-2 pt-1 ${depth > 0 ? "ml-10 sm:ml-16" : "ml-6 sm:ml-10"}`}>
            {node.supporterLinks.map((link) => (
              <div
                key={link.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md bg-[#FAF7F2] border border-[#E8DEC8] text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
                  <span className="font-mono text-[#947228] font-bold select-none">└─</span>
                  <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono font-bold">
                    Supporter
                  </span>
                  <span className="font-semibold text-[#231812] truncate">
                    {link.supporter.displayName}
                  </span>
                  <span className="font-mono text-[11px] text-[#5A4B41]">
                    {link.supporter.contactPhoneE164}
                  </span>
                  {link.supporter.city && (
                    <span className="text-[11px] text-[#735D4F]">
                      • {link.supporter.city}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {link.isPrimary && (
                    <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[#F5E6CA] text-[#7A5B20] font-bold">
                      Primary
                    </span>
                  )}
                  <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-white border border-[#DECDB3] text-[#735D4F]">
                    {link.relationshipType}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Child Nodes */}
        {node.children.length > 0 && (
          <div className="space-y-3 pt-1">
            {node.children.map((child) => renderTreeNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8F5EE] text-[#231812] flex flex-col lg:flex-row antialiased font-sans">
      {/* ============================================================== */}
      {/* 1. STANDALONE ADMIN SIDEBAR (Crisp White & Sacred Teak Luxury) */}
      {/* ============================================================== */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white border-r border-[#E5DFD3] flex flex-col justify-between p-6 shadow-sm transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:h-screen lg:shrink-0 ${
          mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="space-y-8">
          {/* Admin Workspace Header */}
          <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-sm bg-gradient-to-br from-[#F5E6CA] via-[#E5CCA0] to-[#C5A15A] border border-[#C5A15A] flex items-center justify-center text-[#231812] shadow-sm font-serif text-lg font-bold">
                GA
              </div>
              <div>
                <span className="text-xs uppercase tracking-[0.16em] font-serif font-bold text-[#231812] block">
                  GURUSTHAN <span className="text-[#947228] italic">CONNECT</span>
                </span>
                <span className="text-[9px] uppercase tracking-[0.22em] text-[#806859] font-sans block mt-0.5 font-medium">
                  Administrative Workspace
                </span>
              </div>
            </div>
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="lg:hidden text-[#735D4F] hover:text-[#231812] p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Menu */}
          <nav className="space-y-1.5" aria-label="Admin Navigation">
            <button
              onClick={() => {
                setActiveTab("overview");
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded text-xs font-sans tracking-wider uppercase transition-all ${
                activeTab === "overview"
                  ? "bg-[#F3EDE2] text-[#231812] font-semibold border-l-2 border-[#C5A15A] shadow-xs"
                  : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
              }`}
            >
              <div className="flex items-center gap-3">
                <LayoutDashboard className="w-4 h-4 text-[#947228] shrink-0" />
                <span>Overview & KPIs</span>
              </div>
              {activeTab === "overview" && <ChevronRight className="w-3.5 h-3.5 text-[#947228]" />}
            </button>

            <button
              onClick={() => {
                setActiveTab("devotees");
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded text-xs font-sans tracking-wider uppercase transition-all ${
                activeTab === "devotees"
                  ? "bg-[#F3EDE2] text-[#231812] font-semibold border-l-2 border-[#C5A15A] shadow-xs"
                  : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
              }`}
            >
              <div className="flex items-center gap-3">
                <Users className="w-4 h-4 text-[#947228] shrink-0" />
                <span>Registered Users</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EAE2D5] text-[#5C4518] font-mono font-medium">
                {stats?.totalSupporters || 0}
              </span>
            </button>

            {/* PHASE 7: Leadership & Network Tab */}
            <button
              onClick={() => {
                setActiveTab("network");
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded text-xs font-sans tracking-wider uppercase transition-all ${
                activeTab === "network"
                  ? "bg-[#F3EDE2] text-[#231812] font-semibold border-l-2 border-[#C5A15A] shadow-xs"
                  : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
              }`}
            >
              <div className="flex items-center gap-3">
                <Network className="w-4 h-4 text-[#947228] shrink-0" />
                <span>Leadership Network</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EAE2D5] text-[#5C4518] font-mono font-medium">
                {leaders.length}
              </span>
            </button>

            {/* PHASE 8: Financials & Donations Tab */}
            <button
              onClick={() => {
                setActiveTab("donations");
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded text-left text-[11px] font-sans tracking-wide uppercase transition-all ${
                activeTab === "donations"
                  ? "bg-[#F3EDE2] text-[#231812] font-semibold border-l-2 border-[#C5A15A] shadow-xs"
                  : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CreditCard className="w-4 h-4 text-[#947228] shrink-0" />
                <span className="whitespace-nowrap">Financials & Offerings</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EAE2D5] text-[#5C4518] font-mono font-medium">
                {donationStats?.totalDonationsCount ?? donations.length}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab("events");
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded text-xs font-sans tracking-wider uppercase transition-all ${
                activeTab === "events"
                  ? "bg-[#F3EDE2] text-[#231812] font-semibold border-l-2 border-[#C5A15A] shadow-xs"
                  : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
              }`}
            >
              <div className="flex items-center gap-3">
                <Calendar className="w-4 h-4 text-[#947228] shrink-0" />
                <span>Events & Seva</span>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab("seva");
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded text-xs font-sans tracking-wider uppercase transition-all ${
                activeTab === "seva"
                  ? "bg-[#F3EDE2] text-[#231812] font-semibold border-l-2 border-[#C5A15A] shadow-xs"
                  : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
              }`}
            >
              <div className="flex items-center gap-3">
                <Sparkles className="w-4 h-4 text-[#947228] shrink-0" />
                <span>Seva Disciplines</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EAE2D5] text-[#5C4518] font-mono font-medium">
                {stats?.interestStats?.length || 6}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab("audit");
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded text-xs font-sans tracking-wider uppercase transition-all ${
                activeTab === "audit"
                  ? "bg-[#F3EDE2] text-[#231812] font-semibold border-l-2 border-[#C5A15A] shadow-xs"
                  : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
              }`}
            >
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-4 h-4 text-[#947228] shrink-0" />
                <span>Security & Audit</span>
              </div>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </button>

            <button
              onClick={() => {
                setActiveTab("expenses");
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded text-left text-[11px] font-sans tracking-wide uppercase transition-all ${
                activeTab === "expenses"
                  ? "bg-[#F3EDE2] text-[#231812] font-semibold border-l-2 border-[#C5A15A] shadow-xs"
                  : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Wallet className="w-4 h-4 text-[#947228] shrink-0" />
                <span className="whitespace-nowrap">Expense Ledger</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EAE2D5] text-[#5C4518] font-mono font-medium">
                {expenses.length}
              </span>
            </button>

            <button
              onClick={() => {
                setActiveTab("reconciliation");
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded text-left text-[11px] font-sans tracking-wide uppercase transition-all ${
                activeTab === "reconciliation"
                  ? "bg-[#F3EDE2] text-[#231812] font-semibold border-l-2 border-[#C5A15A] shadow-xs"
                  : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Scale className="w-4 h-4 text-[#947228] shrink-0" />
                <span className="whitespace-nowrap">Reconciliation</span>
              </div>
            </button>

            <button
              onClick={() => {
                setActiveTab("sessions");
                setMobileSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded text-left text-[11px] font-sans tracking-wide uppercase transition-all ${
                activeTab === "sessions"
                  ? "bg-[#F3EDE2] text-[#231812] font-semibold border-l-2 border-[#C5A15A] shadow-xs"
                  : "text-[#5A4B41] hover:bg-[#FAF7F2] hover:text-[#231812]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Activity className="w-4 h-4 text-[#947228] shrink-0" />
                <span className="whitespace-nowrap">Sessions & Logins</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EAE2D5] text-[#5C4518] font-mono font-medium">
                {sessionsList.filter((s) => s.isActive).length}
              </span>
            </button>
          </nav>
        </div>

        {/* Sidebar Footer: Admin Profile & Exit Links */}
        <div className="pt-6 border-t border-[#EAE4D9] space-y-4">
          <div className="p-3.5 rounded bg-[#FAF7F2] border border-[#E5DECF] flex items-center gap-3 shadow-xs">
            <div className="w-8 h-8 rounded-full bg-[#EADDC7] border border-[#C5A15A]/40 flex items-center justify-center text-[#5C4518] text-xs font-bold font-serif shrink-0">
              GA
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-xs font-mono text-[#231812] truncate block font-semibold">
                {adminPhone}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-[#947228] font-sans block font-semibold">
                Role: {adminRoles.join(", ")}
              </span>
            </div>
          </div>

          <div className="space-y-1 pt-1">
            <Link
              href="/connect/leader"
              className="w-full flex items-center justify-between px-3 py-2 rounded text-[11px] font-sans tracking-wider uppercase text-[#7A5B20] hover:text-[#231812] hover:bg-[#FAF7F2] transition font-semibold"
            >
              <span>Leader Portal</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#947228]" />
            </Link>

            <Link
              href="/"
              className="w-full flex items-center justify-between px-3 py-2 rounded text-[11px] font-sans tracking-wider uppercase text-[#5A4B41] hover:text-[#231812] hover:bg-[#FAF7F2] transition"
            >
              <span>Public Website</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#806859]" />
            </Link>

            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-between px-3 py-2 rounded text-[11px] font-sans tracking-wider uppercase text-red-700 hover:text-red-900 hover:bg-red-50 transition"
            >
              <span>Sign Out</span>
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Backdrop for mobile sidebar */}
      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs lg:hidden"
        />
      )}

      {/* ============================================================== */}
      {/* 2. MAIN DASHBOARD CONTENT AREA                                */}
      {/* ============================================================== */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-y-auto">
        {/* Top Operational App Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E5DFD3] px-6 sm:px-8 py-4 flex items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded text-[#5A4B41] hover:text-[#231812] hover:bg-[#FAF7F2]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <span className="text-[10px] uppercase tracking-widest text-[#947228] font-sans font-semibold block">
                Workspace / {activeTab.toUpperCase()}
              </span>
              <h1 className="text-lg sm:text-xl font-serif text-[#231812] font-normal leading-tight">
                {activeTab === "overview" && "Sanctuary Metrics & Overview"}
                {activeTab === "devotees" && "Registered Users Directory"}
                {activeTab === "network" && "Leadership Network & Organizational Hierarchy"}
                {activeTab === "donations" && "Financial Treasury & Sacred Seva Offerings"}
                {activeTab === "events" && "Events, Gatherings & Seva Coordination"}
                {activeTab === "seva" && "Seva & Spiritual Disciplines Matrix"}
                {activeTab === "audit" && "Cryptographic Audit Ledger"}
                {activeTab === "expenses" && "Sanctuary Expense Ledger"}
                {activeTab === "reconciliation" && "Treasury Reconciliation"}
                {activeTab === "sessions" && "Active Sessions & Login Attempts"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[10px] font-mono text-[#065F46] font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>PostgreSQL 18.2 Online</span>
            </div>

            <button
              onClick={loadDashboardData}
              disabled={refreshing}
              className="p-2 rounded bg-white border border-[#DFD3C3] text-[#231812] hover:bg-[#FAF7F2] transition disabled:opacity-50 shadow-xs"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-[#947228]" : ""}`} />
            </button>

            {activeTab === "devotees" && (
              <button
                onClick={handleExportCSV}
                className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-sans uppercase tracking-wider font-semibold hover:bg-[#3D2C22] border border-[#C5A15A]/30 transition shadow-sm"
              >
                <Download className="w-3.5 h-3.5 text-[#E5CCA0]" />
                <span>Export CSV</span>
              </button>
            )}

            {activeTab === "network" && (
              <button
                onClick={() => {
                  setAppointModalOpen(true);
                  setActionError(null);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-sans uppercase tracking-wider font-semibold hover:bg-[#3D2C22] border border-[#C5A15A]/30 transition shadow-sm"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#E5CCA0]" />
                <span>Appoint Leader</span>
              </button>
            )}

            {activeTab === "donations" && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setOfflineModalOpen(true);
                    setActionError(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-sans uppercase tracking-wider font-semibold hover:bg-[#3D2C22] border border-[#C5A15A]/30 transition shadow-sm"
                >
                  <Coins className="w-3.5 h-3.5 text-[#E5CCA0]" />
                  <span className="hidden sm:inline">Record</span> Offline
                </button>
                <button
                  onClick={() => {
                    setCreateReferralModalOpen(true);
                    setActionError(null);
                  }}
                  className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded bg-white text-[#231812] text-xs font-sans uppercase tracking-wider font-semibold hover:bg-[#FAF7F2] border border-[#DFD3C3] transition shadow-xs"
                >
                  <Share2 className="w-3.5 h-3.5 text-[#947228]" />
                  <span>Referral Code</span>
                </button>
                <button
                  onClick={handleExportDonationsCSV}
                  className="p-2 rounded bg-white border border-[#DFD3C3] text-[#231812] hover:bg-[#FAF7F2] transition shadow-xs"
                  title="Export Donations CSV"
                >
                  <Download className="w-4 h-4 text-[#947228]" />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Dynamic Tab Body */}
        <div className="p-6 sm:p-8 space-y-8 flex-1 max-w-7xl w-full mx-auto">
          {/* ============================================================== */}
          {/* TAB 1: OVERVIEW & KPIS                                         */}
          {/* ============================================================== */}
          {activeTab === "overview" && stats && (
            <div className="space-y-8 animate-fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-sans font-semibold">
                      Total Devotees
                    </span>
                    <div className="w-8 h-8 rounded bg-[#FBF8F3] border border-[#E8DEC8] flex items-center justify-center text-[#947228]">
                      <Users className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-serif text-[#231812] font-semibold">
                      {stats.totalSupporters}
                    </span>
                    <span className="text-[10px] font-sans text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-semibold border border-emerald-200">
                      Active
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-[#735D4F] font-sans">
                    Profiles registered in Gurusthan Connect
                  </p>
                </div>

                <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-sans font-semibold">
                      Appointed Leaders
                    </span>
                    <div className="w-8 h-8 rounded bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#92400E]">
                      <Network className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-serif text-[#B86624] font-semibold">
                      {leaders.length}
                    </span>
                    <span className="text-[10px] font-mono text-[#947228] font-semibold bg-[#F5EFE4] px-2 py-0.5 rounded border border-[#DECDB3]">
                      Network Nodes
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-[#735D4F] font-sans">
                    Sanctuary leads & regional coordinators
                  </p>
                </div>

                <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-sans font-semibold">
                      Consents Granted
                    </span>
                    <div className="w-8 h-8 rounded bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                      <FileCheck2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-serif text-[#1D4E2C] font-semibold">
                      {stats.totalConsentsGranted || stats.totalSupporters}
                    </span>
                    <span className="text-[10px] font-sans text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      DPDP Compliant
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-[#735D4F] font-sans">
                    Explicit consent with IP & Timestamp logs
                  </p>
                </div>

                <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-sans font-semibold">
                      Audit Ledger
                    </span>
                    <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
                      <Database className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-serif text-[#231812] font-semibold">
                      {stats.totalAuditLogs || auditLogs.length}
                    </span>
                    <span className="text-[10px] font-sans text-emerald-700 font-semibold">
                      Tamper-Evident
                    </span>
                  </div>
                  <p className="mt-2 text-[11px] text-[#735D4F] font-sans">
                    Continuous SHA-256 hash chaining
                  </p>
                </div>
              </div>

              {/* Two Column Layout: Seva Breakdown & Recent Registrations */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-7 bg-white border border-[#E5DFD3] rounded-lg p-6 sm:p-7 shadow-sacred space-y-6">
                  <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
                    <div>
                      <h3 className="text-sm font-sans uppercase tracking-widest text-[#231812] font-bold">
                        Seva Fellowship Distribution
                      </h3>
                      <p className="text-xs text-[#735D4F] font-sans mt-0.5">
                        Devotee participation across all 6 sanctuary service disciplines
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveTab("seva")}
                      className="text-xs font-sans text-[#947228] hover:text-[#231812] font-semibold flex items-center gap-1 transition"
                    >
                      View Matrix <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-4">
                    {stats.interestStats.map((item) => {
                      const percentage =
                        stats.totalSupporters > 0
                          ? Math.round((item.count / stats.totalSupporters) * 100)
                          : 0;
                      return (
                        <div key={item.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-[#231812]">{item.name}</span>
                            <span className="font-mono text-[#947228] font-semibold">
                              {item.count} Devotees ({percentage}%)
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-[#F2ECE1] overflow-hidden border border-[#E5DFD3]">
                            <div
                              className="h-full bg-gradient-to-r from-[#C5A15A] to-[#947228] rounded-full transition-all duration-500"
                              style={{ width: `${Math.max(percentage, item.count > 0 ? 8 : 0)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {stats.languageStats && stats.languageStats.length > 0 && (
                    <div className="pt-4 border-t border-[#EAE4D9] flex items-center gap-4 text-xs">
                      <span className="text-[#735D4F] font-semibold uppercase tracking-wider text-[10px]">
                        Languages:
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {stats.languageStats.map((lang) => (
                          <span
                            key={lang.code}
                            className="px-2.5 py-1 rounded bg-[#FAF7F2] border border-[#E5DECF] font-mono text-[11px] text-[#231812]"
                          >
                            <span className="font-semibold uppercase">{lang.name || lang.code}</span>: {lang.count}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-[#E5DFD3] rounded-lg p-6 sm:p-7 shadow-sacred space-y-6">
                  <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
                    <div>
                      <h3 className="text-sm font-sans uppercase tracking-widest text-[#231812] font-bold">
                        Recent Registrations
                      </h3>
                      <p className="text-xs text-[#735D4F] font-sans mt-0.5">
                        Latest devotees joined the fellowship
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveTab("devotees")}
                      className="text-xs font-sans text-[#947228] hover:text-[#231812] font-semibold flex items-center gap-1 transition"
                    >
                      Directory <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-3.5">
                    {stats.recentSupporters.map((s) => (
                      <div
                        key={s.id}
                        className="p-4 rounded bg-[#FAF7F2] border border-[#E8DEC8] hover:border-[#C5A15A] transition space-y-2 shadow-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#231812]">
                            {s.displayName}
                          </span>
                          <span className="text-[10px] text-[#806859] font-sans">
                            {new Date(s.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-[#5A4B41] font-mono">
                          <span>{s.contactPhoneE164}</span>
                          {s.city && <span className="text-[#947228] font-sans font-medium">• {s.city}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: DEVOTEE DIRECTORY                                       */}
          {/* ============================================================== */}
          {activeTab === "devotees" && (
            <div className="space-y-6 animate-fade-in">
              <div className="p-4 rounded-lg bg-white border border-[#E5DFD3] flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sacred">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-[#806859] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search devotees by name, phone, email, or city..."
                    className="w-full pl-10 pr-4 py-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] placeholder-[#806859] focus:border-[#C5A15A] focus:outline-none font-sans"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                  <Filter className="w-4 h-4 text-[#947228] shrink-0" />
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="px-3.5 py-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none font-sans w-full sm:w-40"
                  >
                    <option value="">All Roles</option>
                    <option value="ADMIN">Admin</option>
                    <option value="LEAD">Leader</option>
                    <option value="SUPPORTER">Supporter</option>
                  </select>
                  <select
                    value={selectedInterest}
                    onChange={(e) => setSelectedInterest(e.target.value)}
                    className="px-3.5 py-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none font-sans w-full sm:w-52"
                  >
                    <option value="">All Seva Offerings</option>
                    {stats?.interestStats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.count})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setAnnaprasadamOnlyFilter((prev) => !prev)}
                    className={`px-3.5 py-2.5 rounded border text-xs font-sans font-medium transition ${
                      annaprasadamOnlyFilter
                        ? "bg-[#231812] text-[#FBF8F3] border-[#231812]"
                        : "bg-[#FAF7F2] text-[#231812] border-[#DFD3C3] hover:border-[#C5A15A]"
                    }`}
                  >
                    1L Annaprasadam ({supporters.filter((s) => isWillingAnnaprasadam1L(s.consents)).length})
                  </button>
                </div>
              </div>

              {/* Devotee Table */}
              <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                        <th className="py-4 px-6">Devotee Name</th>
                        <th className="py-4 px-4">Mobile</th>
                        <th className="py-4 px-4">Location & Language</th>
                        <th className="py-4 px-4">Interested In / Seva</th>
                        <th className="py-4 px-4">Consents</th>
                        <th className="py-4 px-4">Registered</th>
                        <th className="py-4 px-6 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE4D9] font-sans">
                      {filteredSupporters.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-12 text-center text-[#735D4F]">
                            No devotee records match your search criteria.
                          </td>
                        </tr>
                      ) : (
                        filteredSupporters.map((item) => (
                          <tr key={item.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                            <td className="py-4 px-6">
                              <span className="font-semibold text-[#231812] block">
                                {item.displayName}
                              </span>
                              {item.contactEmail && (
                                <span className="text-[10px] text-[#735D4F] block font-mono">
                                  {item.contactEmail}
                                </span>
                              )}
                              {(extractReferralDetails(item.consents).name || extractReferralDetails(item.consents).phone) && (
                                <span className="text-[10px] text-[#805D28] block font-mono mt-0.5">
                                  Ref: {[extractReferralDetails(item.consents).name, extractReferralDetails(item.consents).phone].filter(Boolean).join(" • ")}
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-4 font-mono text-[#5A4B41]">
                              <div className="flex items-center gap-1.5">
                                <span>{item.contactPhoneE164}</span>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              </div>
                            </td>
                            <td className="py-4 px-4 text-[#5A4B41]">
                              <div>
                                {[item.city, item.stateProvince, item.country]
                                  .filter(Boolean)
                                  .join(", ") || "—"}
                              </div>
                              <div className="text-[10px] text-[#735D4F] font-mono">
                                {[item.postalCode, (item.preferredLanguage || "en").toUpperCase()]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {extractInterestedIn(item.consents) && (
                                  <span className="px-2 py-0.5 text-[9px] uppercase tracking-wider bg-[#231812] text-[#FBF8F3] rounded font-semibold">
                                    {extractInterestedIn(item.consents)}
                                  </span>
                                )}
                                {isWillingAnnaprasadam1L(item.consents) && (
                                  <span className="px-2 py-0.5 text-[9px] uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 rounded font-semibold">
                                    1L Annaprasadam
                                  </span>
                                )}
                                {item.interests.length > 0 ? (
                                  item.interests.map((i) => (
                                    <span
                                      key={i.interestId}
                                      className="px-2 py-0.5 text-[9px] uppercase tracking-wider bg-[#F5EFE4] text-[#805D28] rounded border border-[#DECDB3] font-semibold"
                                    >
                                      {i.category.displayName}
                                    </span>
                                  ))
                                ) : !extractInterestedIn(item.consents) ? (
                                  <span className="text-[10px] text-[#735D4F] italic">
                                    General Devotee
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-emerald-50 text-emerald-800 border border-emerald-200">
                                <FileCheck2 className="w-3 h-3 text-emerald-600" />
                                {item.consents?.length || 1} Granted
                              </span>
                            </td>
                            <td className="py-4 px-4 text-[11px] text-[#735D4F] font-mono">
                              {new Date(item.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-4 px-6 text-right">
                              <button
                                onClick={() => setInspectingDevotee(item)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#231812] text-[#FBF8F3] hover:bg-[#C5A15A] hover:text-[#231812] transition text-[11px] font-sans font-semibold shadow-xs"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Inspect</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: LEADERSHIP NETWORK & ORGANIZATIONAL HIERARCHY (PHASE 7) */}
          {/* ============================================================== */}
          {activeTab === "network" && (
            <div className="space-y-6 animate-fade-in">
              {/* Network Metrics Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="p-5 rounded-lg bg-white border border-[#E5DFD3] shadow-sm space-y-1.5">
                  <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-bold block">
                    Total Appointed Leaders
                  </span>
                  <div className="text-2xl font-serif text-[#231812] font-semibold">
                    {leaders.length}
                  </div>
                  <p className="text-[11px] text-[#735D4F]">Recognized in leadership tree</p>
                </div>

                <div className="p-5 rounded-lg bg-white border border-[#E5DFD3] shadow-sm space-y-1.5">
                  <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-bold block">
                    Sanctuary Leads
                  </span>
                  <div className="text-2xl font-serif text-[#947228] font-semibold">
                    {leaders.filter((l) => l.leadershipLevel === "SANCTUARY_LEAD").length}
                  </div>
                  <p className="text-[11px] text-[#735D4F]">Top-tier root leadership</p>
                </div>

                <div className="p-5 rounded-lg bg-white border border-[#E5DFD3] shadow-sm space-y-1.5">
                  <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-bold block">
                    Area Coordinators
                  </span>
                  <div className="text-2xl font-serif text-[#231812] font-semibold">
                    {leaders.filter((l) => l.leadershipLevel === "AREA_COORDINATOR").length}
                  </div>
                  <p className="text-[11px] text-[#735D4F]">Regional and seva coordinators</p>
                </div>

                <div className="p-5 rounded-lg bg-white border border-[#E5DFD3] shadow-sm space-y-1.5">
                  <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-bold block">
                    Active Leader Status
                  </span>
                  <div className="text-2xl font-serif text-emerald-800 font-semibold">
                    {leaders.filter((l) => l.status === "ACTIVE").length} / {leaders.length}
                  </div>
                  <p className="text-[11px] text-emerald-700">Currently active and serving</p>
                </div>
              </div>

              {/* View Mode & Filter Bar */}
              <div className="p-4 rounded-lg bg-white border border-[#E5DFD3] flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#735D4F] uppercase tracking-wider">
                    View Mode:
                  </span>
                  <button
                    onClick={() => setNetworkViewMode("tree")}
                    className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                      networkViewMode === "tree"
                        ? "bg-[#231812] text-[#FBF8F3] shadow-xs"
                        : "bg-[#FAF7F2] text-[#5A4B41] hover:bg-[#F2ECE1]"
                    }`}
                  >
                    <GitBranch className="w-3.5 h-3.5 inline mr-1" />
                    Visual Hierarchy Tree
                  </button>
                  <button
                    onClick={() => setNetworkViewMode("table")}
                    className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                      networkViewMode === "table"
                        ? "bg-[#231812] text-[#FBF8F3] shadow-xs"
                        : "bg-[#FAF7F2] text-[#5A4B41] hover:bg-[#F2ECE1]"
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 inline mr-1" />
                    Leader Directory Table
                  </button>
                </div>

                {networkViewMode === "table" && (
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    <input
                      type="text"
                      value={leaderSearch}
                      onChange={(e) => setLeaderSearch(e.target.value)}
                      placeholder="Search leaders by name, mobile, city..."
                      className="px-3 py-1.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none w-full sm:w-56"
                    />
                    <select
                      value={leaderLevelFilter}
                      onChange={(e) => setLeaderLevelFilter(e.target.value)}
                      className="px-2.5 py-1.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812]"
                    >
                      <option value="">All Levels</option>
                      <option value="SANCTUARY_LEAD">Sanctuary Lead</option>
                      <option value="AREA_COORDINATOR">Area Coordinator</option>
                      <option value="SUB_LEADER">Sub-Leader</option>
                    </select>
                  </div>
                )}
              </div>

              {/* View 1: Visual Hierarchy Tree */}
              {networkViewMode === "tree" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between px-1">
                    <div className="text-xs text-[#735D4F]">
                      Showing multi-level organizational reporting structure. Cycles are prohibited by transactional advisory lock.
                    </div>
                    <span className="text-[10px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-300 px-2 py-0.5 rounded font-semibold">
                      Acyclic Integrity Verified
                    </span>
                  </div>

                  {leaderTree.length === 0 ? (
                    <div className="p-12 text-center text-[#735D4F] text-xs bg-white border border-[#E5DFD3] rounded-lg shadow-sm space-y-3">
                      <Network className="w-10 h-10 text-[#C5A15A] mx-auto" />
                      <p className="font-semibold text-sm text-[#231812]">No leadership appointments yet.</p>
                      <p>Click &quot;Appoint Leader&quot; in the top bar to designate the first Sanctuary Lead.</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {leaderTree.map((rootNode) => renderTreeNode(rootNode, 0))}
                    </div>
                  )}
                </div>
              )}

              {/* View 2: Leader Directory Table */}
              {networkViewMode === "table" && (
                <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                          <th className="py-3.5 px-4">Leader Name</th>
                          <th className="py-3.5 px-4">Level</th>
                          <th className="py-3.5 px-4">Reporting To</th>
                          <th className="py-3.5 px-4">Status</th>
                          <th className="py-3.5 px-4">Assigned Devotees</th>
                          <th className="py-3.5 px-4">Appointed Date</th>
                          <th className="py-3.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EAE4D9] font-sans">
                        {filteredLeaders.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-10 text-center text-[#735D4F]">
                              No leaders match the filter criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredLeaders.map((l) => (
                            <tr key={l.id} className="hover:bg-[#FAF7F2]/80 transition">
                              <td className="py-3.5 px-4">
                                <span className="font-semibold text-[#231812] block">
                                  {l.supporter.displayName}
                                </span>
                                <span className="text-[10px] font-mono text-[#5A4B41]">
                                  {l.supporter.contactPhoneE164}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-[#F2ECE1] text-[#7A5B20] border border-[#DECDB3]">
                                  {l.leadershipLevel}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                {l.parentLeader ? (
                                  <div>
                                    <span className="font-medium text-[#231812] block">
                                      {l.parentLeader.supporter.displayName}
                                    </span>
                                    <span className="text-[9px] text-[#806859] uppercase font-mono">
                                      {l.parentLeader.leadershipLevel}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-[#806859] italic font-serif">
                                    Root Leader
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4">
                                <span
                                  className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-bold ${
                                    l.status === "ACTIVE"
                                      ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                                      : l.status === "SUSPENDED"
                                      ? "bg-amber-50 text-amber-800 border border-amber-300"
                                      : "bg-slate-100 text-slate-700 border border-slate-300"
                                  }`}
                                >
                                  {l.status}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-bold text-[#231812]">
                                {l._count?.supporterLinks || 0}
                              </td>
                              <td className="py-3.5 px-4 text-[11px] font-mono text-[#735D4F]">
                                {new Date(l.createdAt).toLocaleDateString()}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    onClick={() => handleInspectLeader(l.id)}
                                    className="p-1.5 rounded hover:bg-[#FAF7F2] text-[#231812]"
                                    title="Inspect"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setReassignModalLeader(l);
                                      setReassignTargetParentId(l.parentLeaderId || "");
                                      setActionError(null);
                                    }}
                                    className="p-1.5 rounded hover:bg-[#FAF7F2] text-[#947228]"
                                    title="Reassign Parent"
                                  >
                                    <ArrowRightLeft className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setAssignDevoteeLeader(l);
                                      setActionError(null);
                                    }}
                                    className="p-1.5 rounded hover:bg-[#FAF7F2] text-[#7A5B20]"
                                    title="Assign Devotee"
                                  >
                                    <HeartHandshake className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB: EVENTS, PROGRAMMES & SEVA COORDINATION                    */}
          {/* ============================================================== */}
          {activeTab === "events" && (
            <div className="space-y-6 animate-fade-in">
              <EventsManagementSection />
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: SEVA DISCIPLINES MATRIX                                 */}
          {/* ============================================================== */}
          {activeTab === "seva" && (
            <div className="space-y-6 animate-fade-in">
              <div className="border-b border-[#E5DFD3] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-lg font-serif text-[#231812] font-semibold">
                    Seva Disciplines & Volunteer Rosters
                  </h2>
                  <p className="text-xs text-[#735D4F] font-sans mt-0.5">
                    The 6 foundational seva offerings established for ARC Gurusthan Arunachalam
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="text-xs font-sans text-[#947228] font-semibold bg-[#FAF7F2] border border-[#E5DECF] px-3 py-1.5 rounded">
                    Total Seva Enrollments: {stats?.totalActiveInterests || stats?.totalSupporters || 0}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAddCategoryModalOpen(true);
                      setActionError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold hover:bg-[#3D2C22] transition"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#C5A15A]" />
                    <span>Add Category</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {stats?.interestStats.map((item) => (
                  <div
                    key={item.id}
                    className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred space-y-4 flex flex-col justify-between hover:border-[#C5A15A] transition"
                  >
                    <div>
                      <div className="w-10 h-10 rounded bg-[#F9F5EC] border border-[#EADDC7] flex items-center justify-center text-[#947228] mb-3">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <h3 className="text-sm font-bold text-[#231812]">{item.name}</h3>
                      <p className="text-xs text-[#5A4B41] font-sans mt-2 leading-relaxed">
                        Dedicated service discipline supporting spiritual seekers, ashram devotees, and Arunachala pilgrims.
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#EAE4D9] flex items-center justify-between">
                      <span className="text-xs font-sans text-[#735D4F] font-medium">Dedicated Devotees:</span>
                      <span className="text-xl font-serif text-[#947228] font-bold">
                        {item.count}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: FINANCIALS & DONATIONS (Offerings, Treasury & Referrals)  */}
          {/* ============================================================== */}
          {activeTab === "donations" && (
            <div className="space-y-8 animate-fade-in">
              {/* Header Info */}
              <div className="border-b border-[#E5DFD3] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-lg font-serif text-[#231812] font-semibold">
                    Financial Treasury & Sacred Seva Offerings
                  </h2>
                  <p className="text-xs text-[#735D4F] font-sans mt-0.5">
                    Immutable donation records, leader referral tracking, and statutory receipt registers
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#E5DFD3] text-[#947228] font-semibold">
                    {donationStats?.totalDonationsCount || donations.length} Offerings Recorded
                  </span>
                </div>
              </div>

              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-sans font-semibold">
                      Total Collections
                    </span>
                    <div className="w-8 h-8 rounded bg-[#FBF8F3] border border-[#E8DEC8] flex items-center justify-center text-[#947228]">
                      <Coins className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-serif text-[#231812] font-bold mt-3">
                    {donationStats?.totalAmountRupees !== undefined
                      ? formatINR(donationStats.totalAmountRupees)
                      : donationStats?.totalAmountPaisa !== undefined
                      ? formatPaisaINR(donationStats.totalAmountPaisa)
                      : "₹0.00"}
                  </div>
                  <span className="text-[11px] text-[#735D4F] block mt-1">
                    Across {donationStats?.totalDonationsCount || donations.length} verified offerings
                  </span>
                </div>

                <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-sans font-semibold">
                      Today's Offerings
                    </span>
                    <div className="w-8 h-8 rounded bg-[#FBF8F3] border border-[#E8DEC8] flex items-center justify-center text-emerald-700">
                      <Clock className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-serif text-emerald-800 font-bold mt-3">
                    {donationStats?.todayAmountRupees !== undefined
                      ? formatINR(donationStats.todayAmountRupees)
                      : donationStats?.todayAmountPaisa !== undefined
                      ? formatPaisaINR(donationStats.todayAmountPaisa)
                      : "₹0.00"}
                  </div>
                  <span className="text-[11px] text-[#735D4F] block mt-1">
                    Recorded since midnight IST
                  </span>
                </div>

                <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-sans font-semibold">
                      Month's Collections
                    </span>
                    <div className="w-8 h-8 rounded bg-[#FBF8F3] border border-[#E8DEC8] flex items-center justify-center text-[#947228]">
                      <Calendar className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-serif text-[#231812] font-bold mt-3">
                    {donationStats?.monthAmountRupees !== undefined
                      ? formatINR(donationStats.monthAmountRupees)
                      : donationStats?.monthAmountPaisa !== undefined
                      ? formatPaisaINR(donationStats.monthAmountPaisa)
                      : "₹0.00"}
                  </div>
                  <span className="text-[11px] text-[#735D4F] block mt-1">
                    Current calendar month
                  </span>
                </div>

                <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred relative overflow-hidden">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-sans font-semibold">
                      Referral Campaigns
                    </span>
                    <div className="w-8 h-8 rounded bg-[#FBF8F3] border border-[#E8DEC8] flex items-center justify-center text-indigo-700">
                      <Share2 className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-serif text-[#231812] font-bold mt-3">
                    {referralCodes.length}
                  </div>
                  <span className="text-[11px] text-[#735D4F] block mt-1">
                    Active leader referral codes
                  </span>
                </div>
              </div>

              {/* Sub-Tabs Navigation */}
              <div className="flex items-center gap-2 border-b border-[#E5DFD3] pb-2 overflow-x-auto">
                <button
                  onClick={() => setDonationsSubTab("ledger")}
                  className={`px-4 py-2 rounded text-xs font-sans tracking-wider uppercase transition-all flex items-center gap-2 whitespace-nowrap ${
                    donationsSubTab === "ledger"
                      ? "bg-[#231812] text-[#FAF7F2] font-semibold"
                      : "text-[#5A4B41] hover:bg-[#FAF7F2]"
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Offerings Ledger ({donations.length})</span>
                </button>

                <button
                  onClick={() => setDonationsSubTab("referrals")}
                  className={`px-4 py-2 rounded text-xs font-sans tracking-wider uppercase transition-all flex items-center gap-2 whitespace-nowrap ${
                    donationsSubTab === "referrals"
                      ? "bg-[#231812] text-[#FAF7F2] font-semibold"
                      : "text-[#5A4B41] hover:bg-[#FAF7F2]"
                  }`}
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Leader Referrals ({referralCodes.length})</span>
                </button>

                <button
                  onClick={() => setDonationsSubTab("purposes")}
                  className={`px-4 py-2 rounded text-xs font-sans tracking-wider uppercase transition-all flex items-center gap-2 whitespace-nowrap ${
                    donationsSubTab === "purposes"
                      ? "bg-[#231812] text-[#FAF7F2] font-semibold"
                      : "text-[#5A4B41] hover:bg-[#FAF7F2]"
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>Seva Causes Breakdown</span>
                </button>

                <button
                  onClick={() => setDonationsSubTab("claims")}
                  className={`px-4 py-2 rounded text-xs font-sans tracking-wider uppercase transition-all flex items-center gap-2 whitespace-nowrap ${
                    donationsSubTab === "claims"
                      ? "bg-[#231812] text-[#FAF7F2] font-semibold"
                      : "text-[#5A4B41] hover:bg-[#FAF7F2]"
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Devotee Claims ({donorClaims.length})</span>
                </button>
              </div>

              {/* Sub-Tab 1: Ledger Table */}
              {donationsSubTab === "ledger" && (
                <div className="space-y-4">
                  {/* Search and Filters Bar */}
                  <div className="p-4 rounded-lg bg-white border border-[#E5DFD3] flex flex-col md:flex-row items-center justify-between gap-4 shadow-sacred">
                    <div className="relative flex-1 w-full">
                      <Search className="w-4 h-4 text-[#806859] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={donationsSearch}
                        onChange={(e) => setDonationsSearch(e.target.value)}
                        placeholder="Search donations by receipt, donor name, phone, or referral..."
                        className="w-full pl-10 pr-4 py-2 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] placeholder-[#806859] focus:border-[#C5A15A] focus:outline-none font-sans"
                      />
                    </div>

                    <div className="flex items-center gap-3 w-full md:w-auto flex-wrap">
                      <select
                        value={donationsPurposeFilter}
                        onChange={(e) => setDonationsPurposeFilter(e.target.value)}
                        className="px-3 py-2 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none font-sans"
                      >
                        <option value="">All Seva Causes</option>
                        {interestCauses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.displayName}
                          </option>
                        ))}
                        {!interestCauses.some((c) => c.id === "VOLUNTEER_SEVA" || c.displayName.toLowerCase() === "volunteer seva") && (
                          <option value="VOLUNTEER_SEVA">Volunteer Seva</option>
                        )}
                        {!interestCauses.some(
                          (c) =>
                            c.id === "GENERAL_SANCTUARY_SEVA" ||
                            c.id === "GENERAL_DONATION" ||
                            c.displayName.toLowerCase().includes("general ashram seva")
                        ) && (
                          <option value="GENERAL_SANCTUARY_SEVA">General Ashram Seva (Sankalpa)</option>
                        )}
                      </select>

                      <select
                        value={donationsStatusFilter}
                        onChange={(e) => setDonationsStatusFilter(e.target.value)}
                        className="px-3 py-2 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none font-sans"
                      >
                        <option value="">All Statuses</option>
                        <option value="SETTLED">SETTLED</option>
                        <option value="PENDING">PENDING</option>
                        <option value="FAILED">FAILED</option>
                        <option value="PARTIALLY_REFUNDED">PARTIALLY REFUNDED</option>
                        <option value="REFUNDED">REFUNDED</option>
                      </select>

                      <input
                        type="date"
                        value={donationsFromDate}
                        onChange={(e) => setDonationsFromDate(e.target.value)}
                        title="From Date"
                        className="px-2.5 py-2 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812]"
                      />
                      <input
                        type="date"
                        value={donationsToDate}
                        onChange={(e) => setDonationsToDate(e.target.value)}
                        title="To Date"
                        className="px-2.5 py-2 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812]"
                      />
                    </div>
                  </div>

                  {/* Table */}
                  <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                            <th className="py-3 px-4">Receipt #</th>
                            <th className="py-3 px-4">Devotee / Donor</th>
                            <th className="py-3 px-4">Seva Cause</th>
                            <th className="py-3 px-4">Amount (INR)</th>
                            <th className="py-3 px-4">Payment Method</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Referral</th>
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EAE4D9]">
                          {donations.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="py-10 text-center text-[#735D4F] font-sans">
                                No donation records found matching criteria.
                              </td>
                            </tr>
                          ) : (
                            donations.map((d) => {
                              const isRefundable = d.settlementStatus === "SETTLED" || d.settlementStatus === "PARTIALLY_REFUNDED";
                              const remainingRefundablePaisa = d.amountPaisa - d.totalRefundedPaisa;

                              return (
                                <tr key={d.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                                  <td className="py-3 px-4 font-mono font-bold text-[#947228]">
                                    <button
                                      onClick={() => setReceiptModalDonation(d)}
                                      className="hover:underline flex items-center gap-1"
                                      title="View Official Receipt"
                                    >
                                      <FileText className="w-3 h-3 text-[#947228]" />
                                      <span>{d.receiptNumber || (d as any).receipt?.receiptNumber || "REC-PENDING"}</span>
                                    </button>
                                  </td>
                                  <td className="py-3 px-4">
                                    <div className="font-semibold text-[#231812]">{d.donorName || (d as any).donor?.legalName || "Devotee"}</div>
                                    <div className="text-[10px] font-mono text-[#735D4F]">{d.contactPhone || (d as any).donor?.contactPhone || ""}</div>
                                  </td>
                                  <td className="py-3 px-4">
                                    <span className="px-2 py-0.5 rounded bg-[#F4EFE6] border border-[#DECDB3] text-[10px] font-medium text-[#7A5B20]">
                                      {d.purpose.replace(/_/g, " ")}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 font-serif font-bold text-[#231812]">
                                    {d.amountRupees !== undefined ? formatINR(d.amountRupees) : formatPaisaINR(d.amountPaisa)}
                                    {d.totalRefundedPaisa > 0 && (
                                      <span className="block text-[10px] font-sans font-normal text-amber-700">
                                        Refunded: {formatPaisaINR(d.totalRefundedPaisa)}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 font-mono text-[11px] text-[#5A4B41]">
                                    {d.paymentMethod}
                                  </td>
                                  <td className="py-3 px-4">
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                      d.settlementStatus === "SETTLED"
                                        ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                                        : d.settlementStatus === "PARTIALLY_REFUNDED"
                                        ? "bg-amber-50 text-amber-800 border border-amber-300"
                                        : d.settlementStatus === "REFUNDED"
                                        ? "bg-purple-50 text-purple-800 border border-purple-300"
                                        : "bg-gray-100 text-gray-800 border border-gray-300"
                                    }`}>
                                      {d.settlementStatus.replace(/_/g, " ")}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 font-mono text-[10px]">
                                    {(() => {
                                      const codeStr = typeof d.referralCode === "string" 
                                        ? d.referralCode 
                                        : (d.referralCode as any)?.code || (d as any).referralCodeString || null;
                                      return codeStr ? (
                                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 font-semibold">
                                          {codeStr}
                                        </span>
                                      ) : (
                                        <span className="text-[#8A7969]">Direct</span>
                                      );
                                    })()}
                                  </td>
                                  <td className="py-3 px-4 text-[#735D4F] text-[11px]">
                                    {new Date(d.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                                  </td>
                                  <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                                    <button
                                      onClick={() => setReceiptModalDonation(d)}
                                      className="px-2.5 py-1 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[#231812] hover:bg-[#231812] hover:text-[#FBF8F3] transition text-[10px] font-sans font-semibold inline-flex items-center gap-1"
                                      title="View Receipt"
                                    >
                                      <Receipt className="w-3 h-3 text-[#947228]" />
                                      <span>Receipt</span>
                                    </button>
                                    {isRefundable && remainingRefundablePaisa > 0 && (
                                      <button
                                        onClick={() => {
                                          setRefundModalDonation(d);
                                          setRefundAmountRupees((remainingRefundablePaisa / 100).toString());
                                          setRefundReason("");
                                          setActionError(null);
                                        }}
                                        className="px-2.5 py-1 rounded bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-700 hover:text-white transition text-[10px] font-sans font-semibold inline-flex items-center gap-1"
                                        title="Issue Refund"
                                      >
                                        <RotateCcw className="w-3 h-3" />
                                        <span>Refund</span>
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Sub-Tab 2: Leader Referrals */}
              {donationsSubTab === "referrals" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#231812]">Leader Referral Codes</h3>
                      <p className="text-xs text-[#735D4F]">
                        Referral codes track devotional outreach without any personal commissions or ownership.
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setCreateReferralModalOpen(true);
                        setActionError(null);
                      }}
                      className="px-3.5 py-2 rounded bg-[#231812] text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider hover:bg-[#3D2C22] transition shadow-xs flex items-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5 text-[#E5CCA0]" />
                      <span>Create Referral Code</span>
                    </button>
                  </div>

                  <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                            <th className="py-3 px-4">Referral Code</th>
                            <th className="py-3 px-4">Affiliated Leader</th>
                            <th className="py-3 px-4">Leadership Level</th>
                            <th className="py-3 px-4">Total Offerings</th>
                            <th className="py-3 px-4">Total Raised</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EAE4D9]">
                          {referralCodes.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-10 text-center text-[#735D4F] font-sans">
                                No referral codes generated yet. Click "Create Referral Code" to assign one to a leader.
                              </td>
                            </tr>
                          ) : (
                            referralCodes.map((r) => (
                              <tr key={r.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                                <td className="py-3 px-4 font-mono font-bold text-[#947228]">
                                  <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#DECDB3]">
                                    {r.code}
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  <span className="font-semibold text-[#231812]">{r.leader?.name || (r.leader as any)?.supporter?.displayName || "Leader"}</span>
                                  <span className="block text-[10px] font-mono text-[#735D4F]">{r.leader?.phone || (r.leader as any)?.supporter?.contactPhoneE164 || ""}</span>
                                </td>
                                <td className="py-3 px-4">
                                  <span className="px-2 py-0.5 rounded bg-[#F4EFE6] text-[10px] font-medium text-[#7A5B20]">
                                    {(r.leader?.level || (r.leader as any)?.leadershipLevel || "SANCTUARY_LEAD").replace(/_/g, " ")}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-bold text-[#231812]">
                                  {(r as any).stats?.donationsCount ?? r.totalDonationsCount ?? 0} offerings
                                </td>
                                <td className="py-3 px-4 font-serif font-bold text-emerald-800">
                                  {formatINR((r as any).stats?.totalAmountRupees ?? (r.totalAmountPaisa ? r.totalAmountPaisa / 100 : 0))}
                                </td>
                                <td className="py-3 px-4">
                                  <button
                                    onClick={() => handleToggleReferralCode(r.id, r.isActive)}
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase transition ${
                                      r.isActive
                                        ? "bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100"
                                        : "bg-gray-100 text-gray-700 border border-gray-300 hover:bg-gray-200"
                                    }`}
                                  >
                                    {r.isActive ? "ACTIVE" : "INACTIVE"}
                                  </button>
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    onClick={() => {
                                      if (typeof window !== "undefined") {
                                        const shareUrl = `${window.location.origin}/donate?ref=${encodeURIComponent(r.code)}`;
                                        navigator.clipboard.writeText(shareUrl);
                                        alert(`Referral link copied:\n${shareUrl}`);
                                      }
                                    }}
                                    className="px-2.5 py-1 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[#231812] hover:bg-[#231812] hover:text-white transition text-[10px] font-semibold inline-flex items-center gap-1"
                                  >
                                    <Copy className="w-3 h-3 text-[#947228]" />
                                    <span>Copy URL</span>
                                  </button>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Sub-Tab 3: Seva Purpose Breakdown */}
              {donationsSubTab === "purposes" && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {(donationStats?.purposeBreakdown || []).map((p: any) => {
                      const amountPaise = p.totalPaisa !== undefined ? p.totalPaisa : (p.totalRupees || 0) * 100;
                      const totalBasis = donationStats?.totalAmountPaisa || ((donationStats as any)?.totalAmountRupees ? (donationStats as any).totalAmountRupees * 100 : 1);
                      const percentage = Math.round((amountPaise / totalBasis) * 100) || 0;

                      return (
                        <div
                          key={p.purpose}
                          className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred space-y-4 flex flex-col justify-between"
                        >
                          <div>
                            <div className="w-10 h-10 rounded bg-[#F9F5EC] border border-[#EADDC7] flex items-center justify-center text-[#947228] mb-3">
                              <Coins className="w-5 h-5" />
                            </div>
                            <h3 className="text-sm font-bold text-[#231812]">{p.purpose.replace(/_/g, " ")}</h3>
                            <p className="text-xs text-[#5A4B41] font-sans mt-1">
                              Offerings received: <strong className="text-[#231812]">{p.count}</strong>
                            </p>
                          </div>

                          <div className="space-y-2 pt-3 border-t border-[#EAE4D9]">
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-[#735D4F]">Total Offerings:</span>
                              <span className="text-lg font-serif font-bold text-[#947228]">
                                {p.totalPaisa !== undefined ? formatINR(p.totalPaisa) : `₹${(p.totalRupees || 0).toLocaleString("en-IN")}`}
                              </span>
                            </div>
                            {/* Progress bar */}
                            <div className="w-full bg-[#FAF7F2] rounded-full h-2 overflow-hidden border border-[#E5DFD3]">
                              <div
                                className="bg-[#947228] h-2 rounded-full"
                                style={{ width: `${Math.min(100, Math.max(5, percentage))}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-[#735D4F] block text-right">
                              {percentage}% of all collections
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sub-Tab 4: Devotee Claim Requests */}
              {donationsSubTab === "claims" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#231812]">Guest Donation Devotee Claims</h3>
                      <p className="text-xs text-[#735D4F]">
                        When devotees donate as guests and later request linking to their Gurusthan Connect account.
                      </p>
                    </div>
                  </div>

                  <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                            <th className="py-3 px-4">Claimant Supporter</th>
                            <th className="py-3 px-4">Claimant Phone</th>
                            <th className="py-3 px-4">Target Donor Name</th>
                            <th className="py-3 px-4">Donor Total Offerings</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4 text-right">Review Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EAE4D9]">
                          {donorClaims.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-10 text-center text-[#735D4F] font-sans">
                                No guest claim requests pending review.
                              </td>
                            </tr>
                          ) : (
                            donorClaims.map((c) => (
                              <tr key={c.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                                <td className="py-3 px-4 font-semibold text-[#231812]">
                                  {c.supporter.displayName}
                                </td>
                                <td className="py-3 px-4 font-mono text-[11px] text-[#735D4F]">
                                  {c.claimantPhone}
                                </td>
                                <td className="py-3 px-4 font-medium text-[#231812]">
                                  {c.donor.legalName}
                                </td>
                                <td className="py-3 px-4 font-serif font-bold text-emerald-800">
                                  {formatINR(c.donor.totalDonationsPaisa)} ({c.donor.donationsCount})
                                </td>
                                <td className="py-3 px-4">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    c.status === "APPROVED"
                                      ? "bg-emerald-50 text-emerald-800 border border-emerald-300"
                                      : c.status === "REJECTED"
                                      ? "bg-red-50 text-red-800 border border-red-300"
                                      : "bg-amber-50 text-amber-800 border border-amber-300"
                                  }`}>
                                    {c.status}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-[#735D4F] text-[11px]">
                                  {new Date(c.createdAt).toLocaleDateString()}
                                </td>
                                <td className="py-3 px-4 text-right space-x-2">
                                  {c.status === "PENDING" && (
                                    <>
                                      <button
                                        onClick={() => handleResolveClaim(c.id, "APPROVED")}
                                        className="px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 transition text-[10px] font-semibold"
                                      >
                                        Approve
                                      </button>
                                      <button
                                        onClick={() => handleResolveClaim(c.id, "REJECTED")}
                                        className="px-2.5 py-1 rounded bg-red-100 text-red-800 hover:bg-red-200 transition text-[10px] font-semibold"
                                      >
                                        Reject
                                      </button>
                                    </>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 5: AUDIT LEDGER (SHA-256 Tamper-Proof Cryptographic Log)   */}
          {/* ============================================================== */}
          {activeTab === "audit" && (
            <div className="space-y-6 animate-fade-in">
              <div className="border-b border-[#E5DFD3] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-lg font-serif text-[#231812] font-semibold">
                    Cryptographic Audit Ledger
                  </h2>
                  <p className="text-xs text-[#735D4F] font-sans mt-0.5">
                    Immutable append-only records with continuous SHA-256 parent hash verification
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono text-emerald-800 bg-emerald-50 border border-emerald-300 px-3.5 py-1.5 rounded-full font-semibold self-start sm:self-auto">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Chain Integrity Verified</span>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-white border border-[#E5DFD3] flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sacred">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-[#806859] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Search audit ledger by action, entity, hash, actor phone..."
                    className="w-full pl-10 pr-4 py-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] placeholder-[#806859] focus:border-[#C5A15A] focus:outline-none font-sans"
                  />
                </div>

                <div className="flex items-center gap-3 w-full sm:w-auto">
                  <Filter className="w-4 h-4 text-[#947228] shrink-0" />
                  <select
                    value={selectedActionFilter}
                    onChange={(e) => setSelectedActionFilter(e.target.value)}
                    className="px-3.5 py-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none font-sans w-full sm:w-56"
                  >
                    <option value="">All Action Types</option>
                    {availableActions.map((act) => (
                      <option key={act} value={act}>
                        {act}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                        <th className="py-3.5 px-4">Log ID</th>
                        <th className="py-3.5 px-4">Action</th>
                        <th className="py-3.5 px-4">Target Entity</th>
                        <th className="py-3.5 px-4">Actor</th>
                        <th className="py-3.5 px-4">Cryptographic Hash</th>
                        <th className="py-3.5 px-4">Timestamp</th>
                        <th className="py-3.5 px-4 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE4D9] font-mono text-[11px]">
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-[#735D4F] font-sans">
                            No audit log entries match your filter.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-[#FAF7F2]/80 transition-colors">
                            <td className="py-3 px-4 font-bold text-[#947228]">#{log.id}</td>
                            <td className="py-3 px-4 font-sans font-semibold text-[#231812]">
                              <span className="px-2 py-0.5 rounded bg-[#F4EFE6] border border-[#DECDB3] text-[10px] uppercase text-[#7A5B20]">
                                {log.action}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-[#5A4B41] font-sans">
                              {log.targetEntity} ({log.targetId ? log.targetId.slice(0, 8) : "—"}...)
                            </td>
                            <td className="py-3 px-4 text-[#5A4B41]">
                              {log.actorPhone || "SYSTEM"}
                            </td>
                            <td className="py-3 px-4 text-[#735D4F] truncate max-w-[140px]">
                              {log.recordHash ? log.recordHash.slice(0, 16) : "—"}...
                            </td>
                            <td className="py-3 px-4 text-[#735D4F] font-sans">
                              {new Date(log.createdAt).toLocaleString()}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                onClick={() => setInspectingAuditLog(log)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[#231812] hover:bg-[#231812] hover:text-[#FBF8F3] transition text-[10px] font-sans font-semibold"
                              >
                                <Code className="w-3 h-3 text-[#947228]" />
                                <span>Inspect</span>
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: EXPENSE LEDGER (B14) */}
          {activeTab === "expenses" && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5DFD3] pb-4">
                <div>
                  <h2 className="text-lg font-serif text-[#231812] font-semibold">Sanctuary Expense Ledger</h2>
                  <p className="text-xs text-[#735D4F]">Record operational & seva expenses (stored in integer paise) with bill URLs and approvals</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAddExpenseModalOpen(true);
                    setActionError(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold uppercase tracking-wider hover:bg-[#3D2C22] transition self-start"
                >
                  <Plus className="w-3.5 h-3.5 text-[#C5A15A]" />
                  <span>Add Expense</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred">
                  <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-semibold block">Approved Expenses</span>
                  <span className="text-2xl font-serif font-bold text-[#231812] mt-1 block">{formatPaisaINR(expenseSummary.totalApprovedPaise)}</span>
                </div>
                <div className="p-5 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred">
                  <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-semibold block">Pending Approval</span>
                  <span className="text-2xl font-serif font-bold text-[#947228] mt-1 block">{formatPaisaINR(expenseSummary.totalPendingPaise)}</span>
                </div>
                <div className="p-5 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred">
                  <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-semibold block">Rejected</span>
                  <span className="text-2xl font-serif font-bold text-red-700 mt-1 block">{formatPaisaINR(expenseSummary.totalRejectedPaise)}</span>
                </div>
              </div>

              <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                        <th className="py-3.5 px-4">Date</th>
                        <th className="py-3.5 px-4">Title & Paid To</th>
                        <th className="py-3.5 px-4">Category</th>
                        <th className="py-3.5 px-4">Amount</th>
                        <th className="py-3.5 px-4">Bill</th>
                        <th className="py-3.5 px-4">Status</th>
                        <th className="py-3.5 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE4D9]">
                      {expenses.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-10 text-center text-[#735D4F]">No expenses recorded yet.</td>
                        </tr>
                      ) : (
                        expenses.map((exp) => (
                          <tr key={exp.id} className="hover:bg-[#FAF7F2]/80">
                            <td className="py-3 px-4 font-mono text-[11px] text-[#735D4F]">
                              {new Date(exp.expenseDate).toLocaleDateString("en-IN")}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-[#231812]">{exp.title}</div>
                              {exp.paidTo && <div className="text-[11px] text-[#735D4F]">To: {exp.paidTo}</div>}
                            </td>
                            <td className="py-3 px-4 font-mono text-[11px]">{exp.category}</td>
                            <td className="py-3 px-4 font-mono font-semibold text-[#231812]">{formatPaisaINR(exp.amountPaise)}</td>
                            <td className="py-3 px-4">
                              {exp.billUrl ? (
                                <a href={exp.billUrl} target="_blank" rel="noopener noreferrer" className="text-[#947228] hover:underline inline-flex items-center gap-1">
                                  <ExternalLink className="w-3 h-3" /> Bill
                                </a>
                              ) : (
                                <span className="text-[#8A7969]">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                                exp.status === "APPROVED" ? "bg-emerald-50 text-emerald-800 border-emerald-200" :
                                exp.status === "REJECTED" ? "bg-red-50 text-red-700 border-red-200" :
                                "bg-amber-50 text-amber-800 border-amber-200"
                              }`}>{exp.status}</span>
                            </td>
                            <td className="py-3 px-4 text-right space-x-1.5">
                              {exp.status === "PENDING" && (
                                <>
                                  <button type="button" onClick={() => handleExpenseDecision(exp.id, "APPROVED")} className="px-2 py-1 rounded bg-emerald-700 text-white text-[10px] font-semibold">Approve</button>
                                  <button type="button" onClick={() => handleExpenseDecision(exp.id, "REJECTED")} className="px-2 py-1 rounded bg-red-600 text-white text-[10px] font-semibold">Reject</button>
                                </>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: RECONCILIATION (B15) */}
          {activeTab === "reconciliation" && (
            <div className="space-y-6 animate-fade-in">
              <div className="border-b border-[#E5DFD3] pb-4">
                <h2 className="text-lg font-serif text-[#231812] font-semibold">Treasury Reconciliation</h2>
                <p className="text-xs text-[#735D4F]">Net Sanctuary Balance = Settled Donations − Refunds − Approved Expenses</p>
              </div>
              {reconciliation && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred space-y-1">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-semibold block">Gross Settled Donations</span>
                    <span className="text-2xl font-serif font-bold text-emerald-800 block">{formatPaisaINR(reconciliation.grossDonationsPaise)}</span>
                    <span className="text-[11px] text-[#735D4F]">{reconciliation.donationsCount} offerings</span>
                  </div>
                  <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred space-y-1">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-semibold block">Total Refunds</span>
                    <span className="text-2xl font-serif font-bold text-amber-700 block">− {formatPaisaINR(reconciliation.totalRefundsPaise)}</span>
                    <span className="text-[11px] text-[#735D4F]">{reconciliation.refundsCount} refunds</span>
                  </div>
                  <div className="p-6 rounded-lg bg-white border border-[#E5DFD3] shadow-sacred space-y-1">
                    <span className="text-[10px] uppercase tracking-widest text-[#735D4F] font-semibold block">Approved Expenses</span>
                    <span className="text-2xl font-serif font-bold text-red-700 block">− {formatPaisaINR(reconciliation.approvedExpensesPaise)}</span>
                    <span className="text-[11px] text-[#735D4F]">{reconciliation.approvedExpensesCount} approved ({reconciliation.pendingExpensesCount} pending)</span>
                  </div>
                  <div className="p-6 rounded-lg bg-[#231812] text-[#FBF8F3] border border-[#C5A15A] shadow-sacred space-y-1">
                    <span className="text-[10px] uppercase tracking-widest text-[#C5A15A] font-semibold block">Net Sanctuary Balance</span>
                    <span className="text-2xl font-serif font-bold block">{formatPaisaINR(reconciliation.netBalancePaise)}</span>
                    <span className="text-[11px] text-[#DFD3C3]">Reconciled in integer paise</span>
                  </div>
                </div>
              )}

              {ledgerData && (
                <div className="space-y-6">
                  {/* Razorpay Settlements vs Ledger Reconciliation */}
                  <div className={`p-5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    ledgerData.razorpayReconciliation.mismatchFlag
                      ? "bg-rose-50 border-rose-300 text-rose-900"
                      : "bg-emerald-50 border-emerald-200 text-emerald-900"
                  }`}>
                    <div className="space-y-1 text-xs">
                      <div className="font-serif font-bold text-sm">
                        Razorpay Settlements vs Append-Only Ledger:{" "}
                        {ledgerData.razorpayReconciliation.mismatchFlag ? "MISMATCH DETECTED" : "MATCHED"}
                      </div>
                      <div>
                        Gateway Settled ({ledgerData.razorpayReconciliation.gatewaySuccessCount}):{" "}
                        <strong>{formatPaisaINR(Number(ledgerData.razorpayReconciliation.gatewaySuccessTotalPaisa))}</strong>
                        {" • "}
                        Ledger Entries ({ledgerData.razorpayReconciliation.ledgerCount}):{" "}
                        <strong>{formatPaisaINR(Number(ledgerData.razorpayReconciliation.ledgerTotalPaisa))}</strong>
                        {" • "}
                        Variance: <strong>{formatPaisaINR(Number(ledgerData.razorpayReconciliation.mismatchPaisa))}</strong>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="month"
                        value={ledgerMonthFilter}
                        onChange={(e) => {
                          setLedgerMonthFilter(e.target.value);
                          setLedgerFyFilter("");
                        }}
                        className="px-2.5 py-1.5 rounded bg-white border border-[#DFD3C3] text-xs text-[#231812]"
                        title="Filter Month"
                      />
                      <input
                        type="text"
                        placeholder={`FY (e.g. ${ledgerData.currentFy})`}
                        value={ledgerFyFilter}
                        onChange={(e) => {
                          setLedgerFyFilter(e.target.value);
                          setLedgerMonthFilter("");
                        }}
                        className="px-2.5 py-1.5 rounded bg-white border border-[#DFD3C3] text-xs text-[#231812] w-32"
                      />
                      <button
                        type="button"
                        onClick={handleExportLedgerCSV}
                        className="px-3 py-1.5 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold hover:bg-[#3A281E]"
                      >
                        Export CA Ledger CSV
                      </button>
                    </div>
                  </div>

                  {/* Cause-Wise Summary */}
                  <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                    <div className="p-4 border-b border-[#EAE4D9]">
                      <h3 className="text-sm font-bold text-[#231812]">Cause-Wise Collected, Refunded, Spent & Balance</h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                            <th className="py-3 px-4">Cause</th>
                            <th className="py-3 px-4 text-right">Collected</th>
                            <th className="py-3 px-4 text-right">Refunded</th>
                            <th className="py-3 px-4 text-right">Spent</th>
                            <th className="py-3 px-4 text-right">Reversals</th>
                            <th className="py-3 px-4 text-right">Balance</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EAE4D9]">
                          {ledgerData.causeSummary.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-6 text-center text-[#735D4F]">No ledger entries for selected period.</td>
                            </tr>
                          ) : (
                            ledgerData.causeSummary.map((c) => (
                              <tr key={c.cause}>
                                <td className="py-3 px-4 font-semibold text-[#231812]">{c.cause}</td>
                                <td className="py-3 px-4 text-right text-emerald-700 font-mono">{formatPaisaINR(Number(c.collectedPaisa))}</td>
                                <td className="py-3 px-4 text-right text-amber-700 font-mono">{formatPaisaINR(Number(c.refundedPaisa))}</td>
                                <td className="py-3 px-4 text-right text-red-700 font-mono">{formatPaisaINR(Number(c.spentPaisa))}</td>
                                <td className="py-3 px-4 text-right text-[#735D4F] font-mono">{formatPaisaINR(Number(c.reversalPaisa))}</td>
                                <td className="py-3 px-4 text-right font-bold text-[#231812] font-mono">{formatPaisaINR(Number(c.balancePaisa))}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Leader-Wise Collection Report */}
                  {ledgerData.leaderCollectionReport.length > 0 && (
                    <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                      <div className="p-4 border-b border-[#EAE4D9]">
                        <h3 className="text-sm font-bold text-[#231812]">Leader-Wise Referral Collection Report</h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                              <th className="py-3 px-4">Referral Code</th>
                              <th className="py-3 px-4">Leader</th>
                              <th className="py-3 px-4 text-right">Contributions</th>
                              <th className="py-3 px-4 text-right">Total Collected</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EAE4D9]">
                            {ledgerData.leaderCollectionReport.map((l) => (
                              <tr key={l.code}>
                                <td className="py-3 px-4 font-mono text-[#947228] font-semibold">{l.code}</td>
                                <td className="py-3 px-4 text-[#231812]">{l.leaderName}</td>
                                <td className="py-3 px-4 text-right font-mono">{l.count}</td>
                                <td className="py-3 px-4 text-right font-bold font-mono">{formatPaisaINR(Number(l.totalPaisa))}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Append-Only Ledger Entries */}
                  <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                    <div className="p-4 border-b border-[#EAE4D9]">
                      <h3 className="text-sm font-bold text-[#231812]">Append-Only Financial Ledger ({ledgerData.entries.length})</h3>
                      <p className="text-xs text-[#735D4F]">Settled rows are immutable. Corrections are recorded via append-only REVERSAL entries.</p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4">Type</th>
                            <th className="py-3 px-4">Cause</th>
                            <th className="py-3 px-4 text-right">Amount</th>
                            <th className="py-3 px-4">Reference / Notes</th>
                            <th className="py-3 px-4 text-right">Correction</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EAE4D9]">
                          {ledgerData.entries.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="py-6 text-center text-[#735D4F]">No ledger entries recorded yet.</td>
                            </tr>
                          ) : (
                            ledgerData.entries.map((e) => (
                              <tr key={e.id}>
                                <td className="py-3 px-4 font-mono text-[11px] text-[#735D4F]">
                                  {new Date(e.createdAt).toLocaleDateString("en-IN")}
                                </td>
                                <td className="py-3 px-4">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                                    e.entryType === "DONATION" ? "bg-emerald-100 text-emerald-800" :
                                    e.entryType === "REFUND" ? "bg-amber-100 text-amber-800" :
                                    e.entryType === "EXPENSE" ? "bg-rose-100 text-rose-800" :
                                    "bg-slate-200 text-slate-800"
                                  }`}>
                                    {e.entryType}
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-[#231812]">{e.cause}</td>
                                <td className="py-3 px-4 text-right font-mono font-semibold">{formatPaisaINR(Number(e.amountPaisa))}</td>
                                <td className="py-3 px-4 text-[#5A4B41]">
                                  <div className="font-mono text-[11px]">{e.reference || "—"}</div>
                                  {e.notes && <div className="text-[11px] text-[#735D4F]">{e.notes}</div>}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  {e.entryType !== "REVERSAL" && (
                                    <button
                                      type="button"
                                      onClick={() => handleLedgerReversal(e.id)}
                                      className="px-2 py-1 rounded border border-[#DFD3C3] text-[10px] text-[#231812] hover:bg-[#FAF7F2]"
                                    >
                                      Reverse
                                    </button>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB: SESSIONS & LOGIN ATTEMPTS (B17) */}
          {activeTab === "sessions" && (
            <div className="space-y-6 animate-fade-in">
              <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                <div className="p-4 border-b border-[#EAE4D9]">
                  <h3 className="text-sm font-bold text-[#231812]">Database-Validated User Sessions</h3>
                  <p className="text-xs text-[#735D4F]">Revoking a session immediately invalidates that user cookie across all API routes</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                        <th className="py-3 px-4">User</th>
                        <th className="py-3 px-4">Roles</th>
                        <th className="py-3 px-4">IP Address</th>
                        <th className="py-3 px-4">Created</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE4D9]">
                      {sessionsList.map((s) => (
                        <tr key={s.id} className="hover:bg-[#FAF7F2]/80">
                          <td className="py-3 px-4 font-medium text-[#231812]">
                            {s.userEmail || s.userPhone || s.userId.slice(0, 8)}
                            {s.id === currentSessionId && (
                              <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-50 text-[#947228] border border-[#DFD3C3] text-[10px]">Current</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-[10px]">{s.roles.join(", ")}</td>
                          <td className="py-3 px-4 font-mono text-[11px] text-[#735D4F]">{s.ipAddress || "—"}</td>
                          <td className="py-3 px-4 text-[11px] text-[#735D4F]">{new Date(s.createdAt).toLocaleString("en-IN")}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-semibold border ${
                              s.isActive ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-slate-100 text-slate-600 border-slate-200"
                            }`}>{s.isActive ? "ACTIVE" : "REVOKED"}</span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {s.isActive && (
                              <button
                                type="button"
                                onClick={() => handleRevokeSession(s.id)}
                                className="px-2.5 py-1 rounded border border-red-200 bg-red-50 text-red-700 text-[10px] font-semibold hover:bg-red-100"
                              >
                                Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white border border-[#E5DFD3] rounded-lg shadow-sacred overflow-hidden">
                <div className="p-4 border-b border-[#EAE4D9]">
                  <h3 className="text-sm font-bold text-[#231812]">Recent Authentication Attempts</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#FAF7F2] border-b border-[#E5DFD3] text-[10px] uppercase tracking-wider text-[#735D4F] font-bold">
                        <th className="py-3 px-4">Identifier</th>
                        <th className="py-3 px-4">Method</th>
                        <th className="py-3 px-4">Result</th>
                        <th className="py-3 px-4">IP</th>
                        <th className="py-3 px-4">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EAE4D9]">
                      {loginAttempts.map((a) => (
                        <tr key={a.id} className="hover:bg-[#FAF7F2]/80">
                          <td className="py-2.5 px-4 font-mono text-[11px]">{a.identifier}</td>
                          <td className="py-2.5 px-4 font-mono text-[10px]">{a.authType}</td>
                          <td className="py-2.5 px-4">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                              a.success ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"
                            }`}>{a.success ? "SUCCESS" : a.failureReason || "FAILED"}</span>
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-[#735D4F]">{a.ipAddress || "—"}</td>
                          <td className="py-2.5 px-4 text-[11px] text-[#735D4F]">{new Date(a.createdAt).toLocaleString("en-IN")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* B11: ADD SEVA CATEGORY MODAL */}
      {addCategoryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-3">
              <h3 className="text-lg font-serif font-semibold text-[#231812]">Add Seva Discipline Category</h3>
              <button type="button" onClick={() => setAddCategoryModalOpen(false)} className="p-1 text-[#735D4F]"><X className="w-4 h-4" /></button>
            </div>
            {actionError && <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">{actionError}</div>}
            <form onSubmit={handleAddCategory} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#231812] mb-1">Category Name *</label>
                <input type="text" required value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="e.g. Goshala & Nature Care" className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]" />
              </div>
              <div>
                <label className="block font-semibold text-[#231812] mb-1">Description</label>
                <textarea value={newCatDesc} onChange={(e) => setNewCatDesc(e.target.value)} rows={2} placeholder="Brief description..." className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAddCategoryModalOpen(false)} className="px-4 py-2 rounded border border-[#DFD3C3]">Cancel</button>
                <button type="submit" disabled={actionLoading} className="px-4 py-2 rounded bg-[#231812] text-[#FBF8F3] font-semibold">Create Category</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* B14: ADD EXPENSE MODAL */}
      {addExpenseModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-3">
              <h3 className="text-lg font-serif font-semibold text-[#231812]">Record Sanctuary Expense</h3>
              <button type="button" onClick={() => setAddExpenseModalOpen(false)} className="p-1 text-[#735D4F]"><X className="w-4 h-4" /></button>
            </div>
            {actionError && <div className="p-2.5 rounded bg-red-50 border border-red-200 text-xs text-red-800">{actionError}</div>}
            <form onSubmit={handleCreateExpense} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">Expense Title *</label>
                  <input type="text" required value={expTitle} onChange={(e) => setExpTitle(e.target.value)} placeholder="e.g. Rice & Groceries" className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">Amount (INR) *</label>
                  <input type="number" step="0.01" min="0.01" required value={expAmountRupees} onChange={(e) => setExpAmountRupees(e.target.value)} placeholder="e.g. 2500" className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">Category *</label>
                  <select value={expCategory} onChange={(e) => setExpCategory(e.target.value)} className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]">
                    <option value="ANNADANAM">Annadanam</option>
                    <option value="MAINTENANCE">Ashram Maintenance</option>
                    <option value="EVENTS">Events & Retreats</option>
                    <option value="UTILITIES">Utilities & Supplies</option>
                    <option value="GENERAL">General Operations</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">Expense Date</label>
                  <input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">Paid To</label>
                  <input type="text" value={expPaidTo} onChange={(e) => setExpPaidTo(e.target.value)} placeholder="Vendor / Payee" className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">Payment Method</label>
                  <select value={expMethod} onChange={(e) => setExpMethod(e.target.value)} className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]">
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="CASH">Cash</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">Reference / Invoice #</label>
                  <input type="text" value={expRef} onChange={(e) => setExpRef(e.target.value)} placeholder="INV-2026-01" className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]" />
                </div>
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">Bill Photo URL (Optional)</label>
                  <input type="url" value={expBillUrl} onChange={(e) => setExpBillUrl(e.target.value)} placeholder="https://..." className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#231812] mb-1">Notes</label>
                <textarea value={expNotes} onChange={(e) => setExpNotes(e.target.value)} rows={2} className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3]" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAddExpenseModalOpen(false)} className="px-4 py-2 rounded border border-[#DFD3C3]">Cancel</button>
                <button type="submit" disabled={actionLoading} className="px-4 py-2 rounded bg-[#231812] text-[#FBF8F3] font-semibold">Save Expense</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. MODAL: APPOINT LEADER                                       */}
      {/* ============================================================== */}
      {appointModalOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-5 shadow-2xl animate-fade-in font-sans">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#947228] font-bold block">
                  Network Appointment
                </span>
                <h3 className="text-lg font-serif text-[#231812] font-semibold">
                  Appoint Sanctuary Leader
                </h3>
              </div>
              <button
                onClick={() => setAppointModalOpen(false)}
                className="p-1 rounded text-[#735D4F] hover:text-[#231812]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                {actionError}
              </div>
            )}

            <form onSubmit={handleAppointLeader} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Select Devotee (Supporter) *
                </label>
                <select
                  required
                  value={appointSupporterId}
                  onChange={(e) => setAppointSupporterId(e.target.value)}
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                >
                  <option value="">-- Choose Registered User to Appoint --</option>
                  {supporters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.displayName} ({s.contactPhoneE164}) {s.city ? `• ${s.city}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Role *
                </label>
                <select
                  value={appointLevel}
                  onChange={(e) => setAppointLevel(e.target.value as typeof appointLevel)}
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                >
                  <option value="SANCTUARY_LEAD">Leader (Top-level branch leader)</option>
                  <option value="SUB_LEADER">Sub-Leader (Reports to a Leader)</option>
                  <option value="AREA_COORDINATOR">Sub-Leader (Area Coordinator)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Reporting Parent Leader (Optional for Root Leads)
                </label>
                <select
                  value={appointParentId}
                  onChange={(e) => setAppointParentId(e.target.value)}
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                >
                  <option value="">-- None (Root Node / Independent Lead) --</option>
                  {leaders.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.supporter.displayName} ({l.leadershipLevel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Appointment Notes / Seva Responsibility
                </label>
                <textarea
                  value={appointNotes}
                  onChange={(e) => setAppointNotes(e.target.value)}
                  rows={2}
                  placeholder="e.g. Appointed for Arunachala Girivalam pilgrim seva coordination"
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-[#EAE4D9] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAppointModalOpen(false)}
                  className="px-4 py-2 rounded border border-[#DFD3C3] text-xs text-[#5A4B41] hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold uppercase tracking-wider hover:bg-[#3D2C22] transition disabled:opacity-50"
                >
                  {actionLoading ? "Appointing..." : "Confirm Appointment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. MODAL: REASSIGN PARENT (WITH CYCLE PROTECTION)             */}
      {/* ============================================================== */}
      {reassignModalLeader && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-5 shadow-2xl animate-fade-in font-sans">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#947228] font-bold block">
                  Hierarchy Reassignment
                </span>
                <h3 className="text-lg font-serif text-[#231812] font-semibold">
                  Reassign {reassignModalLeader.supporter.displayName}
                </h3>
              </div>
              <button
                onClick={() => setReassignModalLeader(null)}
                className="p-1 rounded text-[#735D4F] hover:text-[#231812]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                {actionError}
              </div>
            )}

            <div className="p-3 rounded bg-[#FAF7F2] border border-[#E8DEC8] text-xs text-[#5A4B41] space-y-1">
              <p>
                <strong>Current Parent:</strong>{" "}
                {reassignModalLeader.parentLeader
                  ? `${reassignModalLeader.parentLeader.supporter.displayName} (${reassignModalLeader.parentLeader.leadershipLevel})`
                  : "None (Root Lead)"}
              </p>
              <p className="text-[11px] text-[#806859]">
                PostgreSQL advisory-lock protects against cyclic and self-reporting loops.
              </p>
            </div>

            <form onSubmit={handleReassignParent} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  New Reporting Parent Leader *
                </label>
                <select
                  value={reassignTargetParentId}
                  onChange={(e) => setReassignTargetParentId(e.target.value)}
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                >
                  <option value="">-- Promote to Independent Root Lead (No Parent) --</option>
                  {leaders
                    .filter((l) => l.id !== reassignModalLeader.id)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.supporter.displayName} ({l.leadershipLevel})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Reassignment Reason (Logged to Audit History) *
                </label>
                <input
                  type="text"
                  required
                  value={reassignReason}
                  onChange={(e) => setReassignReason(e.target.value)}
                  placeholder="e.g. Regional restructuring of Arunachala seva"
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-[#EAE4D9] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReassignModalLeader(null)}
                  className="px-4 py-2 rounded border border-[#DFD3C3] text-xs text-[#5A4B41] hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold uppercase tracking-wider hover:bg-[#3D2C22] transition disabled:opacity-50"
                >
                  {actionLoading ? "Updating..." : "Confirm Reassignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 5. MODAL: CHANGE LEADER STATUS                                 */}
      {/* ============================================================== */}
      {statusModalLeader && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-5 shadow-2xl animate-fade-in font-sans">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#947228] font-bold block">
                  Lifecycle Status
                </span>
                <h3 className="text-lg font-serif text-[#231812] font-semibold">
                  Update Status: {statusModalLeader.supporter.displayName}
                </h3>
              </div>
              <button
                onClick={() => setStatusModalLeader(null)}
                className="p-1 rounded text-[#735D4F] hover:text-[#231812]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                {actionError}
              </div>
            )}

            <form onSubmit={handleStatusChange} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Target Status *
                </label>
                <select
                  value={statusTargetStatus}
                  onChange={(e) => setStatusTargetStatus(e.target.value as typeof statusTargetStatus)}
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                >
                  <option value="ACTIVE">ACTIVE (Fully Serving)</option>
                  <option value="SUSPENDED">SUSPENDED (Temporarily Paused)</option>
                  <option value="RETIRED">RETIRED (Concluded Service)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Status Transition Reason *
                </label>
                <input
                  type="text"
                  required
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  placeholder="e.g. Sabbatical, medical leave, or seva completion"
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-[#EAE4D9] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStatusModalLeader(null);
                    setStatusConfirmOpen(false);
                  }}
                  className="px-4 py-2 rounded border border-[#DFD3C3] text-xs text-[#5A4B41] hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionLoading || statusTargetStatus === statusModalLeader.status}
                  onClick={() => setStatusConfirmOpen(true)}
                  className="px-5 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold uppercase tracking-wider hover:bg-[#3D2C22] transition disabled:opacity-50"
                >
                  {statusTargetStatus === statusModalLeader.status ? "Current Status Selected" : "Continue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* B9 Confirm Popup for Leader Status Change */}
      {statusModalLeader && statusConfirmOpen && (
        <div className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-4 shadow-2xl font-sans">
            <h4 className="text-base font-serif font-bold text-[#231812]">Confirm Status Change</h4>
            <p className="text-xs text-[#5A4B41] leading-relaxed">
              Change <strong>{statusModalLeader.supporter.displayName}</strong> from{" "}
              <span className="font-mono font-semibold">{statusModalLeader.status}</span> to{" "}
              <span className="font-mono font-semibold text-[#947228]">{statusTargetStatus}</span>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStatusConfirmOpen(false)}
                className="px-3.5 py-2 rounded border border-[#DFD3C3] text-xs text-[#5A4B41] hover:bg-[#FAF7F2]"
              >
                Go Back
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={(e) => handleStatusChange(e as unknown as React.FormEvent)}
                className="px-4 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold uppercase tracking-wider hover:bg-[#3D2C22] disabled:opacity-50"
              >
                {actionLoading ? "Updating..." : "Confirm & Apply"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 6. MODAL: ASSIGN DEVOTEE RELATIONSHIP                         */}
      {/* ============================================================== */}
      {assignDevoteeLeader && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-5 shadow-2xl animate-fade-in font-sans">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#947228] font-bold block">
                  Devotee Assignment
                </span>
                <h3 className="text-lg font-serif text-[#231812] font-semibold">
                  Assign Devotee to {assignDevoteeLeader.supporter.displayName}
                </h3>
              </div>
              <button
                onClick={() => setAssignDevoteeLeader(null)}
                className="p-1 rounded text-[#735D4F] hover:text-[#231812]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                {actionError}
              </div>
            )}

            <form onSubmit={handleAssignDevotee} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Select Devotee (Supporter) *
                </label>
                <select
                  required
                  value={assignTargetSupporterId}
                  onChange={(e) => setAssignTargetSupporterId(e.target.value)}
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                >
                  <option value="">-- Choose Devotee to Assign --</option>
                  {supporters
                    .filter((s) => s.id !== assignDevoteeLeader.supporterId)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.displayName} ({s.contactPhoneE164}) {s.city ? `• ${s.city}` : ""}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Relationship Type *
                </label>
                <select
                  value={assignRelationType}
                  onChange={(e) => setAssignRelationType(e.target.value as typeof assignRelationType)}
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                >
                  <option value="SPIRITUAL_MENTOR">SPIRITUAL_MENTOR (Meditation & Spiritual Guide)</option>
                  <option value="SEVA_COORDINATOR">SEVA_COORDINATOR (Seva Activities Coordinator)</option>
                  <option value="REGIONAL_CONTACT">REGIONAL_CONTACT (Area Fellowship Contact)</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isPrimaryCheckbox"
                  checked={assignIsPrimary}
                  onChange={(e) => setAssignIsPrimary(e.target.checked)}
                  className="rounded text-[#C5A15A] focus:ring-[#C5A15A]"
                />
                <label htmlFor="isPrimaryCheckbox" className="font-semibold text-[#231812]">
                  Designate as Primary Mentor/Coordinator for this devotee
                </label>
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Assignment Notes (Optional)
                </label>
                <input
                  type="text"
                  value={assignNotes}
                  onChange={(e) => setAssignNotes(e.target.value)}
                  placeholder="e.g. Supporting Girivalam & Annadanam seva"
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-[#EAE4D9] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAssignDevoteeLeader(null)}
                  className="px-4 py-2 rounded border border-[#DFD3C3] text-xs text-[#5A4B41] hover:bg-[#FAF7F2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold uppercase tracking-wider hover:bg-[#3D2C22] transition disabled:opacity-50"
                >
                  {actionLoading ? "Assigning..." : "Establish Relationship"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 7. DRAWER: INSPECT LEADER & HIERARCHY HISTORY                  */}
      {/* ============================================================== */}
      {inspectingLeaderNode && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-xl md:max-w-2xl bg-white border-l border-[#DFD3C3] p-6 sm:p-8 h-full overflow-y-auto space-y-6 shadow-2xl flex flex-col justify-between animate-fade-in font-sans">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-[#947228] font-bold block">
                    Leadership Profile & Network
                  </span>
                  <h3 className="text-xl sm:text-2xl font-serif text-[#231812] font-semibold">
                    {inspectingLeaderNode.leader.supporter.displayName}
                  </h3>
                </div>
                <button
                  onClick={() => setInspectingLeaderNode(null)}
                  className="p-1.5 rounded-full bg-[#FAF7F2] text-[#735D4F] hover:text-[#231812]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Status and Level */}
              <div className="p-4 rounded-lg bg-[#FAF7F2] border border-[#E8DEC8] space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs uppercase font-bold text-[#7A5B20] bg-[#F2ECE1] px-2 py-0.5 rounded border border-[#DECDB3]">
                    {inspectingLeaderNode.leader.leadershipLevel}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold bg-emerald-100 text-emerald-800">
                    {inspectingLeaderNode.leader.status}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-[#5A4B41] pt-1">
                  <div>
                    <span className="text-[#806859]">Mobile:</span> {inspectingLeaderNode.leader.supporter.contactPhoneE164}
                  </div>
                  <div>
                    <span className="text-[#806859]">Reporting To:</span>{" "}
                    {inspectingLeaderNode.leader.parentLeader
                      ? inspectingLeaderNode.leader.parentLeader.supporter.displayName
                      : "Independent / Root"}
                  </div>
                </div>
              </div>

              {/* Direct Devotees List */}
              <div className="p-4 rounded-lg bg-[#FAF7F2] border border-[#E8DEC8] space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider text-[#947228] font-bold block">
                    Direct Assigned Devotees
                  </span>
                  <span className="text-[10px] font-mono text-[#806859]">
                    {inspectingLeaderNode.supporterLinks.length} Assigned
                  </span>
                </div>

                {inspectingLeaderNode.supporterLinks.length === 0 ? (
                  <p className="text-xs text-[#735D4F] italic">No devotees assigned directly to this leader.</p>
                ) : (
                  <div className="space-y-2">
                    {inspectingLeaderNode.supporterLinks.map((link: any) => (
                      <div
                        key={link.id}
                        className="p-3 rounded bg-white border border-[#E5DFD3] flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-semibold text-[#231812] block">
                            {link.supporter.displayName}
                          </span>
                          <span className="text-[10px] text-[#735D4F] font-mono">
                            {link.supporter.contactPhoneE164}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-[#F2ECE1] text-[#7A5B20] uppercase">
                            {link.relationshipType}
                          </span>
                          {link.isPrimary && (
                            <span className="block text-[9px] text-emerald-700 font-bold uppercase mt-0.5">
                              Primary
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Hierarchy History Ledger */}
              <div className="p-4 rounded-lg bg-[#FAF7F2] border border-[#E8DEC8] space-y-3 text-xs">
                <span className="text-[10px] uppercase tracking-wider text-[#947228] font-bold block">
                  Chronological Appointment & Hierarchy History
                </span>
                {inspectingLeaderNode.history.length === 0 ? (
                  <p className="text-xs text-[#735D4F] italic">No history events recorded yet.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {inspectingLeaderNode.history.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-2.5 rounded bg-white border border-[#E5DFD3] text-[11px] space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#231812]">
                            Status: {ev.newStatus}
                          </span>
                          <span className="text-[10px] text-[#806859] font-mono">
                            {new Date(ev.effectiveFrom).toLocaleDateString()}
                          </span>
                        </div>
                        {ev.reason && (
                          <p className="text-[#5A4B41] text-[10px]">{ev.reason}</p>
                        )}
                        {ev.previousParent && (
                          <p className="text-[9px] text-[#735D4F]">
                            Previous Parent: {ev.previousParent.supporter.displayName}
                          </p>
                        )}
                        {ev.newParent && (
                          <p className="text-[9px] text-[#947228]">
                            New Parent: {ev.newParent.supporter.displayName}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-[#EAE4D9]">
              <button
                onClick={() => setInspectingLeaderNode(null)}
                className="w-full py-2.5 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold uppercase tracking-widest hover:bg-[#3D2C22] transition"
              >
                Close Leader Details
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Devotee Inspect Drawer */}
      {inspectingDevotee && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-xl md:max-w-2xl bg-white border-l border-[#DFD3C3] p-6 sm:p-8 h-full overflow-y-auto space-y-6 shadow-2xl flex flex-col justify-between animate-fade-in font-sans">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-[#947228] font-bold block">
                    Devotee Master Profile
                  </span>
                  <h3 className="text-xl sm:text-2xl font-serif text-[#231812] font-semibold">
                    {inspectingDevotee.displayName}
                  </h3>
                </div>
                <button
                  onClick={() => setInspectingDevotee(null)}
                  className="p-1.5 rounded-full bg-[#FAF7F2] text-[#735D4F] hover:text-[#231812]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* 1. Contact Coordinates */}
              <div className="p-4 rounded-lg bg-[#FAF7F2] border border-[#E8DEC8] space-y-3 text-xs">
                <span className="text-[10px] uppercase tracking-wider text-[#947228] font-bold block">
                  1. Contact Coordinates & Identity
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <span className="text-[9px] text-[#735D4F] block uppercase font-mono">Mobile Number</span>
                    <span className="font-mono font-semibold text-[#231812]">{inspectingDevotee.contactPhoneE164}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-[#735D4F] block uppercase font-mono">WhatsApp Number</span>
                    <span className="font-mono text-[#5A4B41]">{inspectingDevotee.whatsappPhoneE164 || inspectingDevotee.contactPhoneE164}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-[#735D4F] block uppercase font-mono">Email Address</span>
                    <span className="font-mono text-[#5A4B41]">{inspectingDevotee.contactEmail || "Not provided"}</span>
                  </div>
                  <div>
                    <span className="text-[9px] text-[#735D4F] block uppercase font-mono">Residence & Postal Code</span>
                    <span className="text-[#5A4B41]">
                      {[
                        inspectingDevotee.city,
                        inspectingDevotee.stateProvince,
                        inspectingDevotee.country,
                        inspectingDevotee.postalCode,
                      ]
                        .filter(Boolean)
                        .join(", ") || "India"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-[#735D4F] block uppercase font-mono">Language & Status</span>
                    <span className="font-medium uppercase text-[#5A4B41]">
                      {inspectingDevotee.preferredLanguage || "EN"} • {inspectingDevotee.profileStatus}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-[#735D4F] block uppercase font-mono">Interested In</span>
                    <span className="font-semibold text-[#231812]">
                      {extractInterestedIn(inspectingDevotee.consents) || "Not specified"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-[#735D4F] block uppercase font-mono">Registered At</span>
                    <span className="font-mono text-[#5A4B41]">
                      {new Date(inspectingDevotee.createdAt).toLocaleString()}
                    </span>
                  </div>
                  {inspectingDevotee.audioUrl && (
                    <div className="sm:col-span-2 pt-1">
                      <span className="text-[9px] text-[#735D4F] block uppercase font-mono mb-1">Voice Introduction</span>
                      <audio controls src={inspectingDevotee.audioUrl} className="w-full h-9" />
                    </div>
                  )}
                  <div>
                    <span className="text-[9px] text-[#735D4F] block uppercase font-mono">Referred By</span>
                    <span className="font-medium text-[#231812]">
                      {extractReferralDetails(inspectingDevotee.consents).name ||
                      extractReferralDetails(inspectingDevotee.consents).phone
                        ? [
                            extractReferralDetails(inspectingDevotee.consents).name,
                            extractReferralDetails(inspectingDevotee.consents).phone,
                          ]
                            .filter(Boolean)
                            .join(" • ")
                        : "Self / No referral"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] text-[#735D4F] block uppercase font-mono">1L Annaprasadam</span>
                    <span className={`font-semibold ${isWillingAnnaprasadam1L(inspectingDevotee.consents) ? "text-emerald-700" : "text-[#735D4F]"}`}>
                      {isWillingAnnaprasadam1L(inspectingDevotee.consents) ? "I am willing to be a part of the mission to serve 1 Lakh Annaprasadam meals every month." : "Not selected"}
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. Interested In, Consents & Seva Preferences */}
              <div className="p-4 rounded-lg bg-[#FAF7F2] border border-[#E8DEC8] space-y-3 text-xs">
                <span className="text-[10px] uppercase tracking-wider text-[#947228] font-bold block">
                  2. Preferences & Consents
                </span>
                {extractInterestedIn(inspectingDevotee.consents) && (
                  <div className="p-3 rounded bg-white border border-[#E5DFD3] flex items-center justify-between">
                    <span className="font-semibold text-[#231812]">
                      Interested In: {extractInterestedIn(inspectingDevotee.consents)}
                    </span>
                    <span className="text-[9px] text-[#231812] bg-[#F5EFE4] border border-[#DECDB3] px-2 py-0.5 rounded uppercase font-bold">
                      Connect Form
                    </span>
                  </div>
                )}
                {inspectingDevotee.interests.length === 0 && !extractInterestedIn(inspectingDevotee.consents) ? (
                  <p className="text-xs text-[#735D4F] italic">No active seva offerings selected.</p>
                ) : (
                  <div className="space-y-2 pt-1">
                    {inspectingDevotee.interests.map((int) => (
                      <div
                        key={int.interestId}
                        className="p-3 rounded bg-white border border-[#E5DFD3] flex items-center justify-between"
                      >
                        <span className="font-semibold text-[#231812]">{int.category.displayName}</span>
                        <span className="text-[9px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded uppercase font-bold">
                          Active Seva
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-[#EAE4D9]">
              <button
                onClick={() => setInspectingDevotee(null)}
                className="w-full py-2.5 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold uppercase tracking-widest hover:bg-[#3D2C22] transition"
              >
                Close Devotee Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Audit Log Record Modal */}
      {inspectingAuditLog && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-5 shadow-2xl animate-fade-in max-h-[90vh] overflow-y-auto font-sans">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#947228] font-bold block">
                  Cryptographic Audit Inspection
                </span>
                <h3 className="text-lg font-serif text-[#231812] font-semibold">
                  Log Record #{inspectingAuditLog.id} • {inspectingAuditLog.action}
                </h3>
              </div>
              <button
                onClick={() => setInspectingAuditLog(null)}
                className="p-1.5 rounded-full bg-[#FAF7F2] text-[#735D4F] hover:text-[#231812]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-lg bg-[#FAF7F2] border border-[#E8DEC8] space-y-2 text-xs font-mono">
              <div>
                <span className="text-[10px] uppercase text-[#947228] font-bold block">
                  Target Entity & ID:
                </span>
                <span className="text-[#231812] select-all font-semibold">
                  {inspectingAuditLog.targetEntity} / {inspectingAuditLog.targetId}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#947228] font-bold block">
                  Current Record Hash (SHA-256):
                </span>
                <span className="text-[#231812] break-all select-all font-semibold">
                  {inspectingAuditLog.recordHash}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#947228] font-bold block">
                  Previous Record Hash (Parent Chain):
                </span>
                <span className="text-[#5A4B41] break-all select-all">
                  {inspectingAuditLog.prevRecordHash || "GENESIS_NODE"}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs uppercase tracking-wider text-[#231812] font-bold block">
                Sanitized Payload & State Mutation
              </span>
              <pre className="p-4 rounded bg-[#231812] text-[#E5CCA0] font-mono text-[11px] overflow-x-auto border border-[#3D2C22] max-h-60">
                {JSON.stringify(inspectingAuditLog.sanitizedDiff, null, 2)}
              </pre>
            </div>

            <div className="pt-3 border-t border-[#EAE4D9] flex justify-end">
              <button
                onClick={() => setInspectingAuditLog(null)}
                className="px-5 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-sans uppercase tracking-wider font-semibold hover:bg-[#3D2C22] transition"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ============================================================== */}
      {/* 4. MODALS FOR PHASE 8: FINANCIALS & DONATIONS                  */}
      {/* ============================================================== */}

      {/* 4.1 Record Offline Donation Modal */}
      {offlineModalOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-5 shadow-2xl animate-fade-in font-sans">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#947228] font-bold block">
                  Treasury Entry
                </span>
                <h3 className="text-lg font-serif text-[#231812] font-semibold">
                  Record Offline Seva Offering
                </h3>
              </div>
              <button
                onClick={() => setOfflineModalOpen(false)}
                className="p-1 rounded text-[#735D4F] hover:text-[#231812]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                {actionError}
              </div>
            )}

            <form onSubmit={handleRecordOfflineDonation} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">
                    Devotee Legal Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={offlineLegalName}
                    onChange={(e) => setOfflineLegalName(e.target.value)}
                    placeholder="Full Legal Name"
                    className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">
                    Contact Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={offlinePhone}
                    onChange={(e) => setOfflinePhone(e.target.value)}
                    placeholder="+91 XXXXX XXXXX"
                    className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    value={offlineEmail}
                    onChange={(e) => setOfflineEmail(e.target.value)}
                    placeholder="devotee@example.com"
                    className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">
                    Offering Amount (INR) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#735D4F]">₹</span>
                    <input
                      type="number"
                      required
                      min="1"
                      value={offlineAmount}
                      onChange={(e) => setOfflineAmount(e.target.value)}
                      placeholder="e.g. 5000"
                      className="w-full pl-7 pr-3 py-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">
                    Seva Cause *
                  </label>
                  <select
                    value={offlinePurpose}
                    onChange={(e) => setOfflinePurpose(e.target.value)}
                    className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                  >
                    {interestCauses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.displayName}
                      </option>
                    ))}
                    {!interestCauses.some((c) => c.id === "VOLUNTEER_SEVA" || c.displayName.toLowerCase() === "volunteer seva") && (
                      <option value="VOLUNTEER_SEVA">Volunteer Seva</option>
                    )}
                    {!interestCauses.some(
                      (c) =>
                        c.id === "GENERAL_SANCTUARY_SEVA" ||
                        c.id === "GENERAL_DONATION" ||
                        c.displayName.toLowerCase().includes("general ashram seva")
                    ) && (
                      <option value="GENERAL_SANCTUARY_SEVA">General Ashram Seva (Sankalpa)</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#231812] mb-1">
                    Payment Method *
                  </label>
                  <select
                    value={offlinePaymentMethod}
                    onChange={(e) => setOfflinePaymentMethod(e.target.value)}
                    className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                  >
                    <option value="CASH">Cash</option>
                    <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS/IMPS)</option>
                    <option value="CHEQUE">Cheque / Demand Draft</option>
                    <option value="UPI">UPI Direct / QR</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Instrument / Reference Number (Optional)
                </label>
                <input
                  type="text"
                  value={offlineReference}
                  onChange={(e) => setOfflineReference(e.target.value)}
                  placeholder="e.g. UTR / Cheque Number / Deposit slip ID"
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Sankalpa / Seva Notes (Optional)
                </label>
                <textarea
                  value={offlineNotes}
                  onChange={(e) => setOfflineNotes(e.target.value)}
                  rows={2}
                  placeholder="Special puja prayer, remembrance, or devotee notes..."
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-[#EAE4D9] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOfflineModalOpen(false)}
                  className="px-4 py-2 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[#735D4F] hover:text-[#231812]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded bg-[#231812] text-[#FBF8F3] font-semibold hover:bg-[#3D2C22] disabled:opacity-50"
                >
                  {actionLoading ? "Recording..." : "Record Offline Offering"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4.2 Issue Refund Modal */}
      {refundModalDonation && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-5 shadow-2xl animate-fade-in font-sans">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-amber-700 font-bold block">
                  Financial Adjustment
                </span>
                <h3 className="text-lg font-serif text-[#231812] font-semibold">
                  Authorize Seva Offering Refund
                </h3>
              </div>
              <button
                onClick={() => setRefundModalDonation(null)}
                className="p-1 rounded text-[#735D4F] hover:text-[#231812]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Immutability & Limit Trigger Warning */}
            <div className="p-3.5 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <div className="font-semibold flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-amber-700" />
                <span>PostgreSQL Immutability Trigger Protection</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Refunds are validated atomically via trigger <code className="font-mono text-amber-800">trg_validate_refund_limit</code> with row-level locks. Excess refunds will be rejected by the database.
              </p>
            </div>

            <div className="p-3.5 rounded bg-[#FAF7F2] border border-[#E8DEC8] grid grid-cols-3 gap-2 text-center text-xs">
              <div>
                <span className="text-[10px] uppercase text-[#735D4F] block">Original Amount</span>
                <span className="font-serif font-bold text-[#231812]">
                  {formatPaisaINR(refundModalDonation.amountPaisa)}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#735D4F] block">Already Refunded</span>
                <span className="font-serif font-bold text-amber-700">
                  {formatPaisaINR(refundModalDonation.totalRefundedPaisa)}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase text-[#735D4F] block">Max Refundable</span>
                <span className="font-serif font-bold text-emerald-800">
                  {formatPaisaINR(refundModalDonation.amountPaisa - refundModalDonation.totalRefundedPaisa)}
                </span>
              </div>
            </div>

            {actionError && (
              <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                {actionError}
              </div>
            )}

            <form onSubmit={handleIssueRefund} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Refund Amount (INR) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#735D4F]">₹</span>
                  <input
                    type="number"
                    step="0.01"
                    required
                    min="1"
                    max={(refundModalDonation.amountPaisa - refundModalDonation.totalRefundedPaisa) / 100}
                    value={refundAmountRupees}
                    onChange={(e) => setRefundAmountRupees(e.target.value)}
                    className="w-full pl-7 pr-3 py-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Reason for Refund *
                </label>
                <textarea
                  required
                  rows={2}
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="e.g. Accidental duplicate test payment, devotee request..."
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-[#EAE4D9] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRefundModalDonation(null)}
                  className="px-4 py-2 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[#735D4F] hover:text-[#231812]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded bg-amber-700 text-white font-semibold hover:bg-amber-800 disabled:opacity-50"
                >
                  {actionLoading ? "Processing..." : "Authorize Refund"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4.3 Create Referral Code Modal */}
      {createReferralModalOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-[#DFD3C3] rounded-lg p-6 space-y-5 shadow-2xl animate-fade-in font-sans">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#947228] font-bold block">
                  Devotional Outreach
                </span>
                <h3 className="text-lg font-serif text-[#231812] font-semibold">
                  Generate Leader Referral Code
                </h3>
              </div>
              <button
                onClick={() => setCreateReferralModalOpen(false)}
                className="p-1 rounded text-[#735D4F] hover:text-[#231812]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-700">
                {actionError}
              </div>
            )}

            <form onSubmit={handleCreateReferralCode} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Assign to Leader *
                </label>
                <select
                  required
                  value={refLeaderId}
                  onChange={(e) => setRefLeaderId(e.target.value)}
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                >
                  <option value="">-- Choose Active Leader --</option>
                  {leaders.filter(l => l.status === "ACTIVE").map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.supporter.displayName} ({l.leadershipLevel}) • {l.supporter.contactPhoneE164}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Custom Referral Code (Optional)
                </label>
                <input
                  type="text"
                  value={refCustomCode}
                  onChange={(e) => setRefCustomCode(e.target.value.toUpperCase())}
                  placeholder="e.g. REF-MYLEAD (Auto-generated if left empty)"
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs font-mono uppercase text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#231812] mb-1">
                  Maximum Allowable Uses (Optional)
                </label>
                <input
                  type="number"
                  min="1"
                  value={refMaxUses}
                  onChange={(e) => setRefMaxUses(e.target.value)}
                  placeholder="Leave empty for unlimited"
                  className="w-full p-2.5 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-xs text-[#231812] focus:border-[#C5A15A] focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-[#EAE4D9] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateReferralModalOpen(false)}
                  className="px-4 py-2 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[#735D4F] hover:text-[#231812]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded bg-[#231812] text-[#FBF8F3] font-semibold hover:bg-[#3D2C22] disabled:opacity-50"
                >
                  {actionLoading ? "Generating..." : "Generate Referral Code"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4.4 Official Receipt Viewer Modal */}
      {receiptModalDonation && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white border border-[#DFD3C3] rounded-xl p-8 space-y-6 shadow-2xl animate-fade-in font-sans relative">
            <div className="flex items-center justify-between border-b border-[#EAE4D9] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-sm border border-[#C5A15A] bg-[#FAF7F2] flex items-center justify-center text-[#947228] font-serif font-bold text-sm">
                  GA
                </div>
                <div>
                  <span className="text-[10px] uppercase tracking-widest text-[#947228] font-bold block">
                    Gurusthan Arunachalam • Vasudhaika Foundation
                  </span>
                  <h3 className="text-base font-serif text-[#231812] font-semibold">
                    Official Sacred Seva Receipt
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setReceiptModalDonation(null)}
                className="p-1 rounded text-[#735D4F] hover:text-[#231812]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Printable Receipt Body */}
            <div className="space-y-4 text-xs bg-[#FAF7F2] p-5 rounded-lg border border-[#EAE2D5]">
              <div className="flex items-center justify-between pb-3 border-b border-[#E5DECF]">
                <div>
                  <span className="text-[10px] uppercase font-mono text-[#8A7969] block">Receipt Number</span>
                  <span className="font-mono font-bold text-sm text-[#231812]">{receiptModalDonation.receiptNumber}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-mono text-[#8A7969] block">Date of Offering</span>
                  <span className="font-mono text-[#231812]">{new Date(receiptModalDonation.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[10px] uppercase text-[#8A7969] block">Received with Reverence From</span>
                  <span className="font-serif font-semibold text-sm text-[#231812]">{receiptModalDonation.donorName}</span>
                  <span className="block font-mono text-[10px] text-[#735D4F]">{receiptModalDonation.contactPhone}</span>
                  {receiptModalDonation.panMasked && (
                    <span className="block font-mono text-[10px] text-[#947228]">PAN: {receiptModalDonation.panMasked}</span>
                  )}
                </div>

                <div>
                  <span className="text-[10px] uppercase text-[#8A7969] block">Seva Cause / Sankalpa</span>
                  <span className="font-medium text-[#231812]">{receiptModalDonation.purpose.replace(/_/g, " ")}</span>
                  <span className="block text-[10px] text-[#735D4F] mt-1">Payment Mode: {receiptModalDonation.paymentMethod}</span>
                  {(() => {
                    const codeStr = typeof receiptModalDonation.referralCode === "string"
                      ? receiptModalDonation.referralCode
                      : (receiptModalDonation.referralCode as any)?.code || (receiptModalDonation as any).referralCodeString || null;
                    return codeStr ? (
                      <span className="block text-[10px] font-mono text-indigo-700">Referral: {codeStr}</span>
                    ) : null;
                  })()}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E5DECF] flex items-center justify-between">
                <div>
                  <span className="text-[10px] uppercase text-[#8A7969] block">Amount Received (INR)</span>
                  <span className="text-xl font-serif font-bold text-[#947228]">
                    {receiptModalDonation.amountRupees !== undefined ? formatINR(receiptModalDonation.amountRupees) : formatPaisaINR(receiptModalDonation.amountPaisa)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase text-[#8A7969] block">Status</span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold uppercase">
                    {receiptModalDonation.settlementStatus}
                  </span>
                </div>
              </div>
            </div>

            {/* Statutory Disclaimer */}
            <div className="p-3 rounded bg-amber-50/60 border border-amber-200/80 text-[10.5px] text-[#735D4F] space-y-1">
              <strong>Statutory Disclosure:</strong> This document represents an authentic acknowledgement of voluntary religious and spiritual seva offerings dedicated to ARC Gurusthan Arunachalam (Vasudhaika Foundation, Reg: 16/IV/2023, PAN: AADTV9497P). It is not a commercial purchase. Section 80G Reg. No.: AADTV9497P25HY02 (Active till AY 2028-29).
            </div>

            <div className="pt-2 flex items-center justify-between">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 rounded bg-[#FAF7F2] border border-[#DFD3C3] text-[#231812] hover:bg-[#231812] hover:text-[#FAF7F2] transition text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4 text-[#947228]" />
                <span>Print Official Receipt</span>
              </button>

              <button
                onClick={() => setReceiptModalDonation(null)}
                className="px-5 py-2 rounded bg-[#231812] text-[#FBF8F3] text-xs font-semibold uppercase tracking-wider hover:bg-[#3D2C22] transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
