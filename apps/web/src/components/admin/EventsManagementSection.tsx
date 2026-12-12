"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Calendar,
  Users,
  Clock,
  Sparkles,
  Search,
  Filter,
  Plus,
  Edit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Send,
  Loader2,
  XCircle,
  FileText,
  MapPin,
  ChevronRight,
  TrendingUp,
  HeartHandshake,
  Check,
  ListTodo,
  ExternalLink,
  MessageSquare,
  BadgeAlert,
  Coins,
  RefreshCw,
  Download,
  QrCode,
  Eye,
  Archive,
} from "lucide-react";
import { formatPaisaINR } from "@gurusthan/shared";

interface EventStats {
  events: {
    total: number;
    upcoming: number;
    completed: number;
    draft: number;
    cancelled: number;
  };
  registrations: {
    total: number;
    confirmedAttendees: number;
    waitlistedAttendees: number;
    attendedCount: number;
  };
  volunteers: {
    total: number;
    checkedIn: number;
    completed: number;
  };
  sevaTasks: {
    total: number;
    completed: number;
    pending: number;
    urgent: number;
    completionRate: number;
  };
  financials: {
    totalAttributedDonationsPaisa: string;
    totalAttributedDonationsCount: number;
    eventDonationBreakdown: {
      eventId: string;
      title: string;
      slug: string;
      category: string;
      totalPaisa: string;
      donationCount: number;
    }[];
  };
}

interface EventItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string | null;
  venue: string;
  address: string | null;
  startDate: string;
  endDate: string;
  capacity: number;
  registrationDeadline: string | null;
  status: string;
  isPublic: boolean;
  featuredImage: string | null;
  schedule: { time: string; activity: string; description?: string }[] | null;
  stats: {
    totalRegistrations: number;
    confirmedAttendees: number;
    waitlistedAttendees: number;
    attendedCount: number;
    totalVolunteers: number;
    checkedInVolunteers: number;
    totalSevaTasks: number;
    completedSevaTasks: number;
    totalDonationsPaisa: string;
  };
}

interface VolunteerItem {
  id: string;
  eventId: string;
  volunteerName: string;
  contactPhone: string;
  contactEmail: string | null;
  sevaArea: string;
  roleResponsibility: string | null;
  availabilitySchedule: string | null;
  status: string;
  checkedInAt: string | null;
  createdAt: string;
  event: { id: string; title: string; slug: string; startDate: string; status: string };
  assignedLeader: {
    id: string;
    leadershipLevel: string;
    supporter: { displayName: string };
  } | null;
}

interface SevaTaskItem {
  id: string;
  eventId: string | null;
  title: string;
  description: string | null;
  sevaCategory: string;
  priority: string;
  status: string;
  checklists: { text?: string; done?: boolean; task?: string; isCompleted?: boolean; title?: string; name?: string }[] | null;
  dueDate: string | null;
  completedAt: string | null;
  event: { id: string; title: string; slug: string } | null;
  assignedLeader: {
    id: string;
    leadershipLevel: string;
    supporter: { displayName: string };
  } | null;
  assignedVolunteer: {
    id: string;
    volunteerName: string;
    contactPhone: string;
    sevaArea: string;
  } | null;
}

interface NotificationLogItem {
  id: string;
  channel: string;
  recipient: string;
  templateId: string;
  status: string;
  simulationNotice: string;
  dispatchedAt: string;
  payload: Record<string, unknown>;
  event: { id: string; title: string } | null;
  registration: { id: string; registrationNumber: string; participantName: string } | null;
}

interface LeaderNodeOption {
  id: string;
  displayName: string;
  leadershipLevel: string;
}

interface EventRegistrationDetail {
  id: string;
  registrationNumber: string;
  participantName: string;
  contactPhone: string;
  contactEmail: string | null;
  city: string | null;
  attendeeCount: number;
  status: string;
  registeredAt: string;
  checkedInAt: string | null;
  checkedInBy: { id: string; email: string | null } | null;
  supporter: {
    id: string;
    displayName: string;
    city: string | null;
    leaderLinks?: {
      leaderNode: {
        id: string;
        supporter: { displayName: string };
      };
    }[];
  } | null;
}

export function EventsManagementSection() {
  const [subTab, setSubTab] = useState<"overview" | "events" | "volunteers" | "tasks" | "notifications">("overview");
  const [loading, setLoading] = useState(true);

  // Data States
  const [stats, setStats] = useState<EventStats | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerItem[]>([]);
  const [tasks, setTasks] = useState<SevaTaskItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationLogItem[]>([]);
  const [leaders, setLeaders] = useState<LeaderNodeOption[]>([]);

  // Filter States
  const [eventCategoryFilter, setEventCategoryFilter] = useState("");
  const [eventStatusFilter, setEventStatusFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal States
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [isVolunteerModalOpen, setIsVolunteerModalOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);

  // Event Detail & Check-In Modal States
  const [detailEvent, setDetailEvent] = useState<EventItem | null>(null);
  const [detailRegistrations, setDetailRegistrations] = useState<EventRegistrationDetail[]>([]);
  const [detailCapacityUsed, setDetailCapacityUsed] = useState(0);
  const [detailCheckedInCount, setDetailCheckedInCount] = useState(0);
  const [detailSearch, setDetailSearch] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);
  const [qrInput, setQrInput] = useState("");

  // Form Submitting & Messages
  const [actionLoading, setActionLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Event Form State
  const [eventForm, setEventForm] = useState({
    title: "",
    category: "MEDITATION",
    description: "",
    venue: "Main Meditation Pyramid",
    address: "Gurusthan Arunachalam, Girivalam Road, Tiruvannamalai",
    startDate: "",
    endDate: "",
    registrationDeadline: "",
    capacity: 100,
    status: "DRAFT",
    isPublic: true,
    featuredImage: "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=1200&q=80",
    scheduleText: "",
  });

  // Volunteer Form State
  const [volForm, setVolForm] = useState({
    eventId: "",
    volunteerName: "",
    contactPhone: "",
    contactEmail: "",
    sevaArea: "Annadanam",
    roleResponsibility: "Food distribution and dining hall cleaning",
    availabilitySchedule: "Full Day",
    assignedLeaderId: "",
  });

  // Task Form State
  const [taskForm, setTaskForm] = useState({
    eventId: "",
    assignedLeaderId: "",
    assignedVolunteerId: "",
    title: "",
    description: "",
    sevaCategory: "Logistics",
    priority: "MEDIUM",
    status: "PENDING",
    dueDate: "",
    checklistText: "Arrange water pots\nVerify seating mats\nCoordinate sound system",
  });

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      await Promise.all([
        fetchStats(),
        fetchEvents(),
        fetchVolunteers(),
        fetchTasks(),
        fetchNotifications(),
        fetchLeaderOptions(),
      ]);
    } catch (err) {
      console.error("Failed to load events data:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    const res = await fetch("/api/admin/events/stats");
    const data = await res.json();
    if (data.success) setStats(data.stats);
  };

  const fetchEvents = async () => {
    const params = new URLSearchParams();
    if (eventCategoryFilter) params.set("category", eventCategoryFilter);
    if (eventStatusFilter) params.set("status", eventStatusFilter);
    if (searchQuery) params.set("search", searchQuery);

    const res = await fetch(`/api/admin/events?${params.toString()}`);
    const data = await res.json();
    if (data.success) setEvents(data.data || []);
  };

  const fetchVolunteers = async () => {
    const res = await fetch("/api/admin/events/volunteers");
    const data = await res.json();
    if (data.success) setVolunteers(data.volunteers || []);
  };

  const fetchTasks = async () => {
    const res = await fetch("/api/admin/events/seva-tasks");
    const data = await res.json();
    if (data.success) setTasks(data.tasks || []);
  };

  const fetchNotifications = async () => {
    const res = await fetch("/api/admin/events/notifications");
    const data = await res.json();
    if (data.success) setNotifications(data.logs || []);
  };

  const fetchLeaderOptions = async () => {
    try {
      const res = await fetch("/api/admin/leaders");
      const data = await res.json();
      if (data.success && data.leaders) {
        setLeaders(
          data.leaders.map((l: any) => ({
            id: l.id,
            displayName: l.supporter?.displayName || "Unnamed Leader",
            leadershipLevel: l.leadershipLevel,
          }))
        );
      }
    } catch (e) {
      console.error("Failed to fetch leaders:", e);
    }
  };

  const showToast = (type: "success" | "error", text: string) => {
    setFeedbackMessage({ type, text });
    setTimeout(() => setFeedbackMessage(null), 4000);
  };

  // Event Handlers
  const openCreateEventModal = () => {
    setEditingEvent(null);
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 7);
    const endTomorrow = new Date(tomorrow);
    endTomorrow.setHours(endTomorrow.getHours() + 4);

    setEventForm({
      title: "",
      category: "MEDITATION",
      description: "",
      venue: "Main Meditation Pyramid",
      address: "Gurusthan Arunachalam, Girivalam Road, Tiruvannamalai",
      startDate: tomorrow.toISOString().slice(0, 16),
      endDate: endTomorrow.toISOString().slice(0, 16),
      registrationDeadline: tomorrow.toISOString().slice(0, 16),
      capacity: 100,
      status: "DRAFT",
      isPublic: true,
      featuredImage: "https://images.unsplash.com/photo-1545205597-3d9d02c29597?auto=format&fit=crop&w=1200&q=80",
      scheduleText: "06:00 AM - Silent Anapanasati\n08:30 AM - Guruprasadam Annadanam\n10:00 AM - Spiritual Discourse",
    });
    setIsEventModalOpen(true);
  };

  const openEditEventModal = (evt: EventItem) => {
    setEditingEvent(evt);
    const schedStr = evt.schedule && Array.isArray(evt.schedule)
      ? evt.schedule.map((s) => `${s.time} - ${s.activity}${s.description ? ` (${s.description})` : ""}`).join("\n")
      : "";

    setEventForm({
      title: evt.title,
      category: evt.category,
      description: evt.description || "",
      venue: evt.venue,
      address: evt.address || "",
      startDate: new Date(evt.startDate).toISOString().slice(0, 16),
      endDate: new Date(evt.endDate).toISOString().slice(0, 16),
      registrationDeadline: evt.registrationDeadline
        ? new Date(evt.registrationDeadline).toISOString().slice(0, 16)
        : "",
      capacity: evt.capacity,
      status: evt.status,
      isPublic: evt.isPublic,
      featuredImage: evt.featuredImage || "",
      scheduleText: schedStr,
    });
    setIsEventModalOpen(true);
  };

  const handleEventFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);

    try {
      // Parse schedule text lines
      const scheduleItems = eventForm.scheduleText
        .split("\n")
        .filter((l) => l.trim().length > 0)
        .map((l) => {
          const parts = l.split("-");
          return {
            time: parts[0]?.trim() || "06:00 AM",
            activity: parts.slice(1).join("-").trim() || "Gathering Activity",
          };
        });

      const payload = {
        title: eventForm.title,
        category: eventForm.category,
        description: eventForm.description,
        venue: eventForm.venue,
        address: eventForm.address,
        startDate: eventForm.startDate,
        endDate: eventForm.endDate,
        registrationDeadline: eventForm.registrationDeadline || null,
        capacity: Number(eventForm.capacity),
        status: eventForm.status,
        isPublic: eventForm.isPublic,
        featuredImage: eventForm.featuredImage || null,
        schedule: scheduleItems.length > 0 ? scheduleItems : null,
      };

      let res;
      if (editingEvent) {
        res = await fetch(`/api/events/${editingEvent.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        res = await fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save event");
      }

      showToast("success", editingEvent ? "Event updated successfully." : "Event created successfully.");
      setIsEventModalOpen(false);
      fetchEvents();
      fetchStats();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Error saving event");
    } finally {
      setActionLoading(false);
    }
  };

  const handleQuickStatusChange = async (eventId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/events/${eventId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);

      showToast("success", `Event status transitioned to ${newStatus}.`);
      fetchEvents();
      fetchStats();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Failed to update status");
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (!confirm("Are you sure you want to attempt deleting this event? If records exist, restriction rules will block deletion.")) return;
    try {
      const res = await fetch(`/api/events/${eventId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        alert(data.error || "Deletion restricted");
        return;
      }
      showToast("success", "Event deleted successfully.");
      fetchEvents();
      fetchStats();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Failed to delete event");
    }
  };

  // Volunteer Handlers
  const handleVolunteerEnrollSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);

    try {
      const res = await fetch("/api/admin/events/volunteers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(volForm),
      });

      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to enroll volunteer");

      showToast("success", "Volunteer enrolled successfully.");
      setIsVolunteerModalOpen(false);
      fetchVolunteers();
      fetchStats();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Failed to enroll volunteer");
    } finally {
      setActionLoading(false);
    }
  };

  const handleVolunteerStatusUpdate = async (volunteerId: string, status: string, undoCheckIn = false) => {
    try {
      const res = await fetch(`/api/admin/events/volunteers/${volunteerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, undoCheckIn }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);

      showToast("success", undoCheckIn ? "Volunteer check-in undone." : `Volunteer marked as ${status}.`);
      fetchVolunteers();
      fetchStats();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Failed to update volunteer");
    }
  };

  const openEventDetailModal = async (evt: EventItem, search = "") => {
    setDetailEvent(evt);
    setDetailSearch(search);
    setDetailLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/admin/events/${evt.id}/registrations?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to load registrations");
      setDetailRegistrations(data.registrations || []);
      setDetailCapacityUsed(data.capacityUsed ?? 0);
      setDetailCheckedInCount(data.checkedInCount ?? 0);
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Failed to load event details");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleRegistrationCheckIn = async (regIdOrNumber: string, action: "CHECK_IN" | "UNDO") => {
    try {
      const res = await fetch(`/api/admin/events/registrations/${encodeURIComponent(regIdOrNumber)}/check-in`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Check-in failed");
      showToast("success", data.message || "Check-in updated");
      setQrInput("");
      if (detailEvent) {
        await openEventDetailModal(detailEvent, detailSearch);
      }
      fetchEvents();
      fetchStats();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Failed to update check-in");
    }
  };

  const handleExportRegistrationsCsv = () => {
    if (!detailEvent || detailRegistrations.length === 0) return;
    const headers = [
      "Registration Number",
      "Participant Name",
      "Phone",
      "City",
      "Leader",
      "Attendees",
      "Status",
      "Registered At",
      "Checked In At",
      "Checked In By",
    ];
    const escape = (v: string | number | null | undefined) => {
      const s = String(v ?? "");
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows = detailRegistrations.map((r) => [
      r.registrationNumber,
      r.participantName,
      r.contactPhone,
      r.city || r.supporter?.city || "",
      r.supporter?.leaderLinks?.[0]?.leaderNode?.supporter?.displayName || "",
      r.attendeeCount,
      r.status,
      new Date(r.registeredAt).toISOString(),
      r.checkedInAt ? new Date(r.checkedInAt).toISOString() : "",
      r.checkedInBy?.email || "",
    ]);
    const csv = [headers.map(escape).join(","), ...rows.map((row) => row.map(escape).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${detailEvent.slug}-registrations.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Seva Task Handlers
  const handleTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);

    try {
      const checklists = taskForm.checklistText
        .split("\n")
        .filter((l) => l.trim().length > 0)
        .map((text) => ({ text: text.trim(), done: false }));

      const res = await fetch("/api/admin/events/seva-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: taskForm.eventId || null,
          assignedLeaderId: taskForm.assignedLeaderId || null,
          assignedVolunteerId: taskForm.assignedVolunteerId || null,
          title: taskForm.title,
          description: taskForm.description,
          sevaCategory: taskForm.sevaCategory,
          priority: taskForm.priority,
          status: taskForm.status,
          dueDate: taskForm.dueDate || null,
          checklists,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to create task");

      showToast("success", "Seva task created successfully.");
      setIsTaskModalOpen(false);
      fetchTasks();
      fetchStats();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Failed to create task");
    } finally {
      setActionLoading(false);
    }
  };

  const handleTaskToggleChecklist = async (task: SevaTaskItem, itemIdx: number) => {
    if (!task.checklists) return;
    const updatedChecklists = [...task.checklists];
    updatedChecklists[itemIdx].done = !updatedChecklists[itemIdx].done;

    // Check if all done
    const allDone = updatedChecklists.every((i) => i.done);

    try {
      const res = await fetch(`/api/admin/events/seva-tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checklists: updatedChecklists,
          status: allDone ? "COMPLETED" : "IN_PROGRESS",
        }),
      });
      const data = await res.json();
      if (data.success) {
        fetchTasks();
        fetchStats();
      }
    } catch (err) {
      console.error("Failed to toggle checklist:", err);
    }
  };

  const handleTaskStatusChange = async (taskId: string, status: string) => {
    try {
      const res = await fetch(`/api/admin/events/seva-tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error);

      showToast("success", `Task marked as ${status}.`);
      fetchTasks();
      fetchStats();
    } catch (err: unknown) {
      showToast("error", err instanceof Error ? err.message : "Failed to update task");
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION HEADER & SUB-NAVIGATION */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#E8DFD1]">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase bg-[#C5A059]/20 text-[#8B263E] border border-[#C5A059]/40 mb-1">
            <Sparkles className="w-3 h-3 text-[#C5A059]" />
            <span>Phase 9 • Events & Seva Operations</span>
          </div>
          <h2 className="font-serif text-2xl font-bold text-[#2C221E]">Events, Programmes & Seva Coordination</h2>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            onClick={() => {
              fetchEvents();
              fetchStats();
              fetchVolunteers();
              fetchTasks();
            }}
            className="p-2 bg-white border border-[#D9CEBD] rounded-xl text-xs text-[#5A453A] hover:bg-[#F3EDE2] transition-colors"
            title="Refresh Events Data"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={openCreateEventModal}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#C5A059] text-white rounded-xl text-xs font-serif font-semibold hover:bg-[#B38E46] transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" /> Create Event
          </button>
          <button
            onClick={() => {
              setVolForm((prev) => ({ ...prev, eventId: events[0]?.id || "" }));
              setIsVolunteerModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#F3EDE2] text-[#2C221E] border border-[#D9CEBD] rounded-xl text-xs font-serif hover:bg-[#EAE2D5] transition-colors"
          >
            <Users className="w-3.5 h-3.5 text-[#C5A059]" /> Enroll Volunteer
          </button>
          <button
            onClick={() => {
              setTaskForm((prev) => ({ ...prev, eventId: events[0]?.id || "" }));
              setIsTaskModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#F3EDE2] text-[#2C221E] border border-[#D9CEBD] rounded-xl text-xs font-serif hover:bg-[#EAE2D5] transition-colors"
          >
            <ListTodo className="w-3.5 h-3.5 text-[#C5A059]" /> New Seva Task
          </button>
        </div>
      </div>

      {/* FEEDBACK TOAST */}
      {feedbackMessage && (
        <div
          className={`p-3.5 rounded-xl text-xs flex items-center gap-2 shadow-sm animate-fadeIn ${
            feedbackMessage.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {feedbackMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
          )}
          <span>{feedbackMessage.text}</span>
        </div>
      )}

      {/* SUB-TABS */}
      <div className="flex items-center gap-2 border-b border-[#E8DFD1] overflow-x-auto pb-2 scrollbar-none">
        <button
          onClick={() => setSubTab("overview")}
          className={`px-4 py-2 rounded-xl text-xs font-serif transition-all ${
            subTab === "overview"
              ? "bg-[#2C221E] text-white font-semibold shadow-xs"
              : "bg-white text-[#5A453A] border border-[#E8DFD1] hover:bg-[#F3EDE2]"
          }`}
        >
          Overview & Metrics
        </button>
        <button
          onClick={() => setSubTab("events")}
          className={`px-4 py-2 rounded-xl text-xs font-serif transition-all ${
            subTab === "events"
              ? "bg-[#2C221E] text-white font-semibold shadow-xs"
              : "bg-white text-[#5A453A] border border-[#E8DFD1] hover:bg-[#F3EDE2]"
          }`}
        >
          Event Directory ({events.length})
        </button>
        <button
          onClick={() => setSubTab("volunteers")}
          className={`px-4 py-2 rounded-xl text-xs font-serif transition-all ${
            subTab === "volunteers"
              ? "bg-[#2C221E] text-white font-semibold shadow-xs"
              : "bg-white text-[#5A453A] border border-[#E8DFD1] hover:bg-[#F3EDE2]"
          }`}
        >
          Volunteers ({volunteers.length})
        </button>
        <button
          onClick={() => setSubTab("tasks")}
          className={`px-4 py-2 rounded-xl text-xs font-serif transition-all ${
            subTab === "tasks"
              ? "bg-[#2C221E] text-white font-semibold shadow-xs"
              : "bg-white text-[#5A453A] border border-[#E8DFD1] hover:bg-[#F3EDE2]"
          }`}
        >
          Seva Tasks ({tasks.length})
        </button>
        <button
          onClick={() => setSubTab("notifications")}
          className={`px-4 py-2 rounded-xl text-xs font-serif transition-all ${
            subTab === "notifications"
              ? "bg-[#2C221E] text-white font-semibold shadow-xs"
              : "bg-white text-[#5A453A] border border-[#E8DFD1] hover:bg-[#F3EDE2]"
          }`}
        >
          Notification Logs (Simulated)
        </button>
      </div>

      {/* 1. OVERVIEW & METRICS SUB-TAB */}
      {subTab === "overview" && stats && (
        <div className="space-y-6">
          {/* Top 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-[#E8DFD1] shadow-xs">
              <span className="text-[10px] font-mono uppercase text-[#8C7A6B] tracking-wider block mb-1">
                Programme Portfolio
              </span>
              <div className="text-2xl font-serif font-bold text-[#2C221E]">{stats.events.total} Events</div>
              <div className="flex items-center gap-2 mt-2 text-[11px] text-[#6B5A4E]">
                <span className="text-emerald-700 font-semibold">{stats.events.upcoming} Upcoming</span>
                <span>•</span>
                <span>{stats.events.completed} Completed</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#E8DFD1] shadow-xs">
              <span className="text-[10px] font-mono uppercase text-[#8C7A6B] tracking-wider block mb-1">
                Registrations & Attendance
              </span>
              <div className="text-2xl font-serif font-bold text-[#2C221E]">
                {stats.registrations.confirmedAttendees} Confirmed
              </div>
              <div className="flex items-center gap-2 mt-2 text-[11px] text-[#6B5A4E]">
                <span>{stats.registrations.total} Bookings</span>
                <span>•</span>
                <span className="text-amber-700">{stats.registrations.waitlistedAttendees} Waitlisted</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#E8DFD1] shadow-xs">
              <span className="text-[10px] font-mono uppercase text-[#8C7A6B] tracking-wider block mb-1">
                Volunteer Service Corps
              </span>
              <div className="text-2xl font-serif font-bold text-[#2C221E]">{stats.volunteers.total} Volunteers</div>
              <div className="flex items-center gap-2 mt-2 text-[11px] text-[#6B5A4E]">
                <span className="text-emerald-700 font-semibold">{stats.volunteers.checkedIn} Checked-in</span>
                <span>•</span>
                <span>{stats.volunteers.completed} Completed</span>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 border border-[#E8DFD1] shadow-xs">
              <span className="text-[10px] font-mono uppercase text-[#8C7A6B] tracking-wider block mb-1">
                Seva Task Execution
              </span>
              <div className="text-2xl font-serif font-bold text-[#2C221E]">
                {stats.sevaTasks.completionRate}% Done
              </div>
              <div className="flex items-center gap-2 mt-2 text-[11px] text-[#6B5A4E]">
                <span>{stats.sevaTasks.completed} of {stats.sevaTasks.total} Completed</span>
                {stats.sevaTasks.urgent > 0 && (
                  <span className="text-rose-700 font-semibold">• {stats.sevaTasks.urgent} Urgent</span>
                )}
              </div>
            </div>
          </div>

          {/* Event-Wise Financial Offering Breakdown */}
          <div className="bg-white rounded-2xl p-6 border border-[#E8DFD1] shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-serif text-lg font-bold text-[#2C221E] flex items-center gap-2">
                  <Coins className="w-5 h-5 text-[#C5A059]" /> Event-Wise Sacred Offerings
                </h3>
                <p className="text-xs text-[#705E51]">
                  Financial contributions directly attributed to specific spiritual events (from immutable Donation model).
                </p>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-mono uppercase text-[#8C7A6B]">Total Attributed</span>
                <div className="font-serif text-xl font-bold text-[#8B263E]">
                  {formatPaisaINR(BigInt(stats.financials.totalAttributedDonationsPaisa || "0"))}
                </div>
              </div>
            </div>

            {stats.financials.eventDonationBreakdown.length === 0 ? (
              <div className="p-8 text-center bg-[#FAF8F5] rounded-xl border border-[#F0EAE1] text-xs text-[#7A695C]">
                No donations currently attributed to events. Donations can be linked via offline entry or referral campaigns.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8F5] text-[#8C7A6B] font-mono uppercase text-[10px] border-b border-[#E8DFD1]">
                    <tr>
                      <th className="py-2.5 px-4">Event Programme</th>
                      <th className="py-2.5 px-4">Category</th>
                      <th className="py-2.5 px-4 text-center">Offerings Count</th>
                      <th className="py-2.5 px-4 text-right">Total Collection</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE1]">
                    {stats.financials.eventDonationBreakdown.map((item) => (
                      <tr key={item.eventId} className="hover:bg-[#FAF8F5] transition-colors">
                        <td className="py-3 px-4 font-semibold text-[#2C221E]">{item.title}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#F3EDE2] text-[#8B263E]">
                            {item.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center text-[#5A453A]">{item.donationCount}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#2C221E]">
                          {formatPaisaINR(BigInt(item.totalPaisa || "0"))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. EVENT DIRECTORY SUB-TAB */}
      {subTab === "events" && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-[#E8DFD1] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <input
                type="text"
                placeholder="Search events..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="px-3.5 py-1.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs w-48 focus:outline-none focus:ring-1 focus:ring-[#C5A059]"
              />
              <select
                value={eventCategoryFilter}
                onChange={(e) => setEventCategoryFilter(e.target.value)}
                className="px-3 py-1.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#5A453A]"
              >
                <option value="">All Categories</option>
                <option value="MEDITATION">Meditation</option>
                <option value="RETREAT">Retreat</option>
                <option value="ANNADANAM">Annadanam</option>
                <option value="GIRIVALAM">Girivalam</option>
                <option value="DISCOURSE">Discourse</option>
                <option value="SEVA">Seva</option>
              </select>
              <select
                value={eventStatusFilter}
                onChange={(e) => setEventStatusFilter(e.target.value)}
                className="px-3 py-1.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#5A453A]"
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="PUBLISHED">Published</option>
                <option value="COMPLETED">Completed</option>
                <option value="ARCHIVED">Archived</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
            <button
              onClick={fetchEvents}
              className="px-3 py-1.5 bg-[#F6F2EA] border border-[#D9CEBD] rounded-xl text-xs font-serif text-[#5A453A] hover:bg-[#EAE2D5]"
            >
              Apply Filter
            </button>
          </div>

          {/* Events Table */}
          <div className="bg-white rounded-2xl border border-[#E8DFD1] overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#8C7A6B] font-mono uppercase text-[10px] border-b border-[#E8DFD1]">
                  <tr>
                    <th className="py-3 px-4">Event Programme</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Date & Venue</th>
                    <th className="py-3 px-4 text-center">Attendees / Cap</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE1]">
                  {events.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-[#8C7A6B]">
                        No events found matching your criteria.
                      </td>
                    </tr>
                  ) : (
                    events.map((evt) => (
                      <tr key={evt.id} className="hover:bg-[#FAF8F5] transition-colors">
                        <td className="py-3.5 px-4">
                          <strong className="text-[#2C221E] block text-sm">{evt.title}</strong>
                          <span className="text-[11px] text-[#8C7A6B] font-mono">/events/{evt.slug}</span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#F3EDE2] text-[#8B263E] border border-[#C5A059]/30">
                            {evt.category}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-[#5A453A]">
                          <div>{new Date(evt.startDate).toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })}</div>
                          <div className="text-[11px] text-[#8C7A6B]">{evt.venue}</div>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <strong className="text-[#2C221E]">{evt.stats.confirmedAttendees}</strong>
                          <span className="text-[#8C7A6B]"> / {evt.capacity > 0 ? evt.capacity : "∞"}</span>
                          {evt.stats.waitlistedAttendees > 0 && (
                            <span className="block text-[10px] text-amber-700">({evt.stats.waitlistedAttendees} waitlisted)</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                              evt.status === "PUBLISHED"
                                ? "bg-emerald-100 text-emerald-800"
                                : evt.status === "DRAFT"
                                ? "bg-slate-100 text-slate-800"
                                : evt.status === "COMPLETED"
                                ? "bg-blue-100 text-blue-800"
                                : evt.status === "CANCELLED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-zinc-100 text-zinc-800"
                            }`}
                          >
                            {evt.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => openEventDetailModal(evt)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#2C221E] text-[#F9F6F0] rounded text-[11px] hover:bg-[#3F312B]"
                              title="Registrations, Volunteers, CSV & Check-In"
                            >
                              <Eye className="w-3 h-3" /> Manage
                            </button>
                            {evt.status === "DRAFT" && (
                              <button
                                onClick={() => handleQuickStatusChange(evt.id, "PUBLISHED")}
                                className="px-2.5 py-1 bg-emerald-600 text-white rounded text-[11px] hover:bg-emerald-700"
                                title="Publish Event"
                              >
                                Publish
                              </button>
                            )}
                            {evt.status === "PUBLISHED" && (
                              <button
                                onClick={() => handleQuickStatusChange(evt.id, "COMPLETED")}
                                className="px-2.5 py-1 bg-blue-600 text-white rounded text-[11px] hover:bg-blue-700"
                                title="Mark Completed"
                              >
                                Complete
                              </button>
                            )}
                            {evt.status !== "ARCHIVED" && (
                              <button
                                onClick={() => handleQuickStatusChange(evt.id, "ARCHIVED")}
                                className="p-1.5 text-[#8C7A6B] hover:text-amber-700"
                                title="Archive Event"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                            )}
                            <Link
                              href={`/events/${evt.slug}`}
                              target="_blank"
                              className="p-1.5 text-[#8C7A6B] hover:text-[#C5A059]"
                              title="Public Event Page"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </Link>
                            <button
                              onClick={() => openEditEventModal(evt)}
                              className="p-1.5 text-[#5A453A] hover:text-[#C5A059]"
                              title="Edit Details"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteEvent(evt.id)}
                              className="p-1.5 text-[#8C7A6B] hover:text-rose-700"
                              title="Delete Event (RESTRICT enforced)"
                            >
                              <Trash2 className="w-4 h-4" />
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
        </div>
      )}

      {/* 3. VOLUNTEER MANAGEMENT SUB-TAB */}
      {subTab === "volunteers" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-[#E8DFD1] flex items-center justify-between text-xs">
            <span className="text-[#6B5A4E]">
              Total Active Seva Volunteers enrolled for events: <strong>{volunteers.length}</strong>
            </span>
            <button
              onClick={() => {
                setVolForm((prev) => ({ ...prev, eventId: events[0]?.id || "" }));
                setIsVolunteerModalOpen(true);
              }}
              className="px-3 py-1.5 bg-[#C5A059] text-white rounded-xl font-serif text-xs hover:bg-[#B38E46]"
            >
              Enroll Volunteer
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-[#E8DFD1] overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#8C7A6B] font-mono uppercase text-[10px] border-b border-[#E8DFD1]">
                  <tr>
                    <th className="py-3 px-4">Volunteer Name & Phone</th>
                    <th className="py-3 px-4">Event</th>
                    <th className="py-3 px-4">Seva Area & Responsibility</th>
                    <th className="py-3 px-4">Coordinating Leader</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE1]">
                  {volunteers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-[#8C7A6B]">
                        No volunteers enrolled yet.
                      </td>
                    </tr>
                  ) : (
                    volunteers.map((vol) => (
                      <tr key={vol.id} className="hover:bg-[#FAF8F5] transition-colors">
                        <td className="py-3 px-4">
                          <strong className="text-[#2C221E] block">{vol.volunteerName}</strong>
                          <span className="text-[11px] text-[#8C7A6B]">{vol.contactPhone}</span>
                        </td>
                        <td className="py-3 px-4 text-[#5A453A]">
                          <strong>{vol.event?.title || "General Event"}</strong>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-[#8B263E] block">{vol.sevaArea}</span>
                          <span className="text-[11px] text-[#7A695C]">{vol.roleResponsibility || "General Seva"}</span>
                        </td>
                        <td className="py-3 px-4 text-[#5A453A]">
                          {vol.assignedLeader?.supporter?.displayName ? (
                            <span>{vol.assignedLeader.supporter.displayName} ({vol.assignedLeader.leadershipLevel})</span>
                          ) : (
                            <span className="text-[#8C7A6B] italic">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                              vol.status === "CHECKED_IN"
                                ? "bg-emerald-100 text-emerald-800"
                                : vol.status === "COMPLETED"
                                ? "bg-blue-100 text-blue-800"
                                : vol.status === "ASSIGNED"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-100 text-slate-800"
                            }`}
                          >
                            {vol.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {vol.status === "ENROLLED" && (
                              <>
                                <button
                                  onClick={() => handleVolunteerStatusUpdate(vol.id, "ASSIGNED")}
                                  className="px-2.5 py-1 bg-amber-600 text-white rounded text-[10px] hover:bg-amber-700 font-sans"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => handleVolunteerStatusUpdate(vol.id, "CANCELLED")}
                                  className="px-2.5 py-1 bg-rose-100 text-rose-800 rounded text-[10px] hover:bg-rose-200 font-sans"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {vol.status !== "CHECKED_IN" && vol.status !== "COMPLETED" && vol.status !== "CANCELLED" && (
                              <button
                                onClick={() => handleVolunteerStatusUpdate(vol.id, "CHECKED_IN")}
                                className="px-2.5 py-1 bg-emerald-600 text-white rounded text-[10px] hover:bg-emerald-700 font-sans"
                              >
                                Check In
                              </button>
                            )}
                            {vol.status === "CHECKED_IN" && (
                              <>
                                <button
                                  onClick={() => handleVolunteerStatusUpdate(vol.id, "COMPLETED")}
                                  className="px-2.5 py-1 bg-blue-600 text-white rounded text-[10px] hover:bg-blue-700 font-sans"
                                >
                                  Complete Service
                                </button>
                                <button
                                  onClick={() => handleVolunteerStatusUpdate(vol.id, "ASSIGNED", true)}
                                  className="px-2 py-1 bg-slate-100 text-slate-700 rounded text-[10px] hover:bg-slate-200 font-sans"
                                >
                                  Undo
                                </button>
                              </>
                            )}
                          </div>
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

      {/* 4. SEVA TASKS SUB-TAB */}
      {subTab === "tasks" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-[#E8DFD1] flex items-center justify-between text-xs">
            <span className="text-[#6B5A4E]">
              Seva activities and checklists for coordinated event support.
            </span>
            <button
              onClick={() => {
                setTaskForm((prev) => ({ ...prev, eventId: events[0]?.id || "" }));
                setIsTaskModalOpen(true);
              }}
              className="px-3 py-1.5 bg-[#C5A059] text-white rounded-xl font-serif text-xs hover:bg-[#B38E46]"
            >
              Create Seva Activity
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {tasks.length === 0 ? (
              <div className="col-span-full py-12 text-center bg-white rounded-2xl border border-[#E8DFD1] text-xs text-[#8C7A6B]">
                No seva activities currently created.
              </div>
            ) : (
              tasks.map((task) => (
                <div key={task.id} className="bg-white rounded-2xl p-5 border border-[#E8DFD1] shadow-xs space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold mb-1 ${
                          task.priority === "URGENT"
                            ? "bg-rose-100 text-rose-800"
                            : task.priority === "HIGH"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-[#F3EDE2] text-[#5A453A]"
                        }`}
                      >
                        {task.priority} PRIORITY • {task.sevaCategory}
                      </span>
                      <h4 className="font-serif font-bold text-[#2C221E] text-sm">{task.title}</h4>
                      {task.event && <span className="text-[11px] text-[#8C7A6B]">{task.event.title}</span>}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                        task.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-800"
                          : task.status === "IN_PROGRESS"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-slate-100 text-slate-800"
                      }`}
                    >
                      {task.status}
                    </span>
                  </div>

                  {task.description && <p className="text-xs text-[#6B5A4E] leading-relaxed">{task.description}</p>}

                  {/* Checklist items */}
                  {task.checklists && task.checklists.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#F0EAE1]">
                      <span className="text-[10px] font-mono text-[#8C7A6B] uppercase">Checklist Progress:</span>
                      {task.checklists.map((item, idx) => {
                        const isDone = Boolean(item.isCompleted || item.done);
                        const labelText = item.task || item.text || item.title || item.name || `Milestone ${idx + 1}`;
                        return (
                          <div
                            key={idx}
                            onClick={() => handleTaskToggleChecklist(task, idx)}
                            className="flex items-center gap-2 text-xs text-[#2C221E] cursor-pointer hover:text-[#C5A059]"
                          >
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() => {}}
                              className="rounded border-[#C5A059] text-[#C5A059] focus:ring-0 cursor-pointer"
                            />
                            <span className={isDone ? "line-through text-[#8C7A6B]" : ""}>{labelText}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Assignees Footer */}
                  <div className="pt-3 border-t border-[#F0EAE1] flex items-center justify-between text-[11px] text-[#8C7A6B]">
                    <div>
                      {task.assignedLeader?.supporter?.displayName ? (
                        <span>Lead: {task.assignedLeader.supporter.displayName}</span>
                      ) : (
                        <span>Lead: Unassigned</span>
                      )}
                    </div>
                    {task.status !== "COMPLETED" ? (
                      <button
                        onClick={() => handleTaskStatusChange(task.id, "COMPLETED")}
                        className="px-2.5 py-1 bg-emerald-600 text-white rounded text-[10px] font-sans hover:bg-emerald-700"
                      >
                        Mark Complete
                      </button>
                    ) : (
                      <span className="text-emerald-700 font-semibold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Completed
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 5. NOTIFICATION SIMULATION LOG SUB-TAB */}
      {subTab === "notifications" && (
        <div className="space-y-4">
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-start gap-3">
            <BadgeAlert className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" />
            <div>
              <strong className="block font-serif text-sm">Simulation Only — Zero Live Gateway Invocations</strong>
              <p className="mt-0.5 leading-relaxed">
                In strict accordance with project safety guidelines, all SMS, WhatsApp and email dispatches are simulated and preserved in the append-only audit ledger without incurring gateway fees or reaching external mobile devices.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E8DFD1] overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F5] text-[#8C7A6B] font-mono uppercase text-[10px] border-b border-[#E8DFD1]">
                  <tr>
                    <th className="py-3 px-4">Channel & Recipient</th>
                    <th className="py-3 px-4">Template ID</th>
                    <th className="py-3 px-4">Associated Programme / Devotee</th>
                    <th className="py-3 px-4">Dispatched At</th>
                    <th className="py-3 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EAE1]">
                  {notifications.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-[#8C7A6B]">
                        No notification logs recorded yet. Register for an event to generate simulated dispatch logs.
                      </td>
                    </tr>
                  ) : (
                    notifications.map((log) => (
                      <tr key={log.id} className="hover:bg-[#FAF8F5] transition-colors">
                        <td className="py-3 px-4">
                          <strong className="text-[#2C221E] block font-mono">{log.recipient}</strong>
                          <span className="text-[10px] font-mono uppercase text-[#C5A059] font-bold">
                            {log.channel}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-[#5A453A]">{log.templateId}</td>
                        <td className="py-3 px-4 text-[#5A453A]">
                          <div>{log.event?.title || "General Event"}</div>
                          {log.registration && (
                            <span className="text-[10px] font-mono text-[#8C7A6B]">
                              Reg: {log.registration.registrationNumber} ({log.registration.participantName})
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-[#8C7A6B]">
                          {new Date(log.dispatchedAt).toLocaleTimeString("en-IN", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}{" "}
                          • {new Date(log.dispatchedAt).toLocaleDateString("en-IN")}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                            SIMULATED
                          </span>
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

      {/* CREATE / EDIT EVENT MODAL */}
      {isEventModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full border border-[#D9CEBD] shadow-2xl my-8">
            <div className="flex items-center justify-between pb-4 border-b border-[#E8DFD1] mb-6">
              <h3 className="font-serif text-xl font-bold text-[#2C221E]">
                {editingEvent ? "Edit Event Programme" : "Create New Event Programme"}
              </h3>
              <button
                onClick={() => setIsEventModalOpen(false)}
                className="text-[#8C7A6B] hover:text-[#2C221E]"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEventFormSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">
                  Event Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mahashivaratri Akhanda Mouna Dhyana Intensive"
                  value={eventForm.title}
                  onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E] focus:ring-1 focus:ring-[#C5A059]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Category *</label>
                  <select
                    value={eventForm.category}
                    onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                  >
                    <option value="MEDITATION">Meditation & Dhyana</option>
                    <option value="RETREAT">Retreat & Deeksha</option>
                    <option value="ANNADANAM">Annadanam Seva</option>
                    <option value="GIRIVALAM">Girivalam Sadhana</option>
                    <option value="DISCOURSE">Spiritual Discourse</option>
                    <option value="SEVA">Voluntary Seva</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Status *</label>
                  <select
                    value={eventForm.status}
                    onChange={(e) => setEventForm({ ...eventForm, status: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PUBLISHED">Published</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="ARCHIVED">Archived</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Venue Name *</label>
                  <input
                    type="text"
                    required
                    value={eventForm.venue}
                    onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Address</label>
                  <input
                    type="text"
                    value={eventForm.address}
                    onChange={(e) => setEventForm({ ...eventForm, address: e.target.value })}
                    className="w-full px-3.5 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Start Date & Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={eventForm.startDate}
                    onChange={(e) => setEventForm({ ...eventForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">End Date & Time *</label>
                  <input
                    type="datetime-local"
                    required
                    value={eventForm.endDate}
                    onChange={(e) => setEventForm({ ...eventForm, endDate: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Capacity (0 = unlimited)</label>
                  <input
                    type="number"
                    min="0"
                    value={eventForm.capacity}
                    onChange={(e) => setEventForm({ ...eventForm, capacity: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Description</label>
                <textarea
                  rows={2}
                  value={eventForm.description}
                  onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">
                  Schedule (One activity per line: "Time - Activity")
                </label>
                <textarea
                  rows={3}
                  value={eventForm.scheduleText}
                  onChange={(e) => setEventForm({ ...eventForm, scheduleText: e.target.value })}
                  placeholder="06:00 AM - Morning Sadhana&#10;08:30 AM - Guruprasadam&#10;10:00 AM - Discourses"
                  className="w-full px-3.5 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs font-mono"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="isPublic"
                  checked={eventForm.isPublic}
                  onChange={(e) => setEventForm({ ...eventForm, isPublic: e.target.checked })}
                  className="rounded border-[#C5A059] text-[#C5A059] focus:ring-0"
                />
                <label htmlFor="isPublic" className="text-xs text-[#5A453A] cursor-pointer">
                  Publicly visible on <code>/events</code> listing
                </label>
              </div>

              <div className="flex gap-3 pt-4 border-t border-[#E8DFD1]">
                <button
                  type="button"
                  onClick={() => setIsEventModalOpen(false)}
                  className="flex-1 py-2.5 bg-[#F6F2EA] text-[#5A453A] rounded-xl text-xs font-serif hover:bg-[#EAE2D5]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-2.5 bg-[#C5A059] text-white rounded-xl text-xs font-serif hover:bg-[#B38E46] disabled:opacity-50"
                >
                  {actionLoading ? "Saving..." : editingEvent ? "Update Event" : "Create Event"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ENROLL VOLUNTEER MODAL */}
      {isVolunteerModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full border border-[#D9CEBD] shadow-2xl">
            <h3 className="font-serif text-lg font-bold text-[#2C221E] mb-4">Enroll Event Volunteer</h3>
            <form onSubmit={handleVolunteerEnrollSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Select Event *</label>
                <select
                  required
                  value={volForm.eventId}
                  onChange={(e) => setVolForm({ ...volForm, eventId: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                >
                  <option value="">Choose an Event</option>
                  {events.map((evt) => (
                    <option key={evt.id} value={evt.id}>
                      {evt.title} ({evt.category})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Volunteer Name *</label>
                <input
                  type="text"
                  required
                  value={volForm.volunteerName}
                  onChange={(e) => setVolForm({ ...volForm, volunteerName: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Contact Phone *</label>
                <input
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={volForm.contactPhone}
                  onChange={(e) => setVolForm({ ...volForm, contactPhone: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Seva Area *</label>
                <input
                  type="text"
                  required
                  placeholder="Annadanam, Audio/Video, Hall Logistics, Medical..."
                  value={volForm.sevaArea}
                  onChange={(e) => setVolForm({ ...volForm, sevaArea: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Assign to Leader (Optional)</label>
                <select
                  value={volForm.assignedLeaderId}
                  onChange={(e) => setVolForm({ ...volForm, assignedLeaderId: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                >
                  <option value="">No Coordinating Leader</option>
                  {leaders.map((ldr) => (
                    <option key={ldr.id} value={ldr.id}>
                      {ldr.displayName} ({ldr.leadershipLevel})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 pt-3 border-t border-[#E8DFD1]">
                <button
                  type="button"
                  onClick={() => setIsVolunteerModalOpen(false)}
                  className="flex-1 py-2 bg-[#F6F2EA] text-[#5A453A] rounded-xl text-xs font-serif"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-2 bg-[#C5A059] text-white rounded-xl text-xs font-serif hover:bg-[#B38E46]"
                >
                  {actionLoading ? "Enrolling..." : "Enroll Volunteer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE SEVA TASK MODAL */}
      {isTaskModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full border border-[#D9CEBD] shadow-2xl">
            <h3 className="font-serif text-lg font-bold text-[#2C221E] mb-4">Create Seva Activity Task</h3>
            <form onSubmit={handleTaskSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Associated Event</label>
                <select
                  value={taskForm.eventId}
                  onChange={(e) => setTaskForm({ ...taskForm, eventId: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                >
                  <option value="">General Ashram Task</option>
                  {events.map((evt) => (
                    <option key={evt.id} value={evt.id}>
                      {evt.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Task Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Set up seating mats in pyramid"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Category *</label>
                  <input
                    type="text"
                    required
                    value={taskForm.sevaCategory}
                    onChange={(e) => setTaskForm({ ...taskForm, sevaCategory: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Priority</label>
                  <select
                    value={taskForm.priority}
                    onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">Assign to Leader</label>
                <select
                  value={taskForm.assignedLeaderId}
                  onChange={(e) => setTaskForm({ ...taskForm, assignedLeaderId: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs text-[#2C221E]"
                >
                  <option value="">Unassigned Leader</option>
                  {leaders.map((ldr) => (
                    <option key={ldr.id} value={ldr.id}>
                      {ldr.displayName} ({ldr.leadershipLevel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#5A453A] uppercase mb-1">
                  Checklist Items (One item per line)
                </label>
                <textarea
                  rows={3}
                  value={taskForm.checklistText}
                  onChange={(e) => setTaskForm({ ...taskForm, checklistText: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FCFBF7] border border-[#D9CEBD] rounded-xl text-xs font-mono"
                />
              </div>

              <div className="flex gap-3 pt-3 border-t border-[#E8DFD1]">
                <button
                  type="button"
                  onClick={() => setIsTaskModalOpen(false)}
                  className="flex-1 py-2 bg-[#F6F2EA] text-[#5A453A] rounded-xl text-xs font-serif"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="flex-1 py-2 bg-[#C5A059] text-white rounded-xl text-xs font-serif hover:bg-[#B38E46]"
                >
                  {actionLoading ? "Creating..." : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EVENT DETAIL, REGISTRATIONS, CSV EXPORT & QR CHECK-IN MODAL */}
      {detailEvent && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto border border-[#D9CEBD] shadow-2xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E8DFD1]">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-serif text-xl font-bold text-[#2C221E]">{detailEvent.title}</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#F3EDE2] text-[#8B263E]">
                    {detailEvent.status}
                  </span>
                </div>
                <p className="text-xs text-[#6B5A4E] mt-0.5">
                  {new Date(detailEvent.startDate).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} • {detailEvent.venue}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-xl bg-[#FAF8F5] border border-[#E8DFD1] text-xs font-mono text-[#2C221E]">
                  Capacity: <strong>{detailCapacityUsed}</strong> / {detailEvent.capacity > 0 ? detailEvent.capacity : "∞"} • Checked In: <strong className="text-emerald-700">{detailCheckedInCount}</strong>
                </span>
                <button
                  onClick={handleExportRegistrationsCsv}
                  disabled={detailRegistrations.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#2C221E] text-white rounded-xl text-xs font-serif hover:bg-[#3F312B] disabled:opacity-40"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
                <button
                  onClick={() => setDetailEvent(null)}
                  className="p-1.5 text-[#8C7A6B] hover:text-[#2C221E]"
                >
                  <XCircle className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Search & QR Check-In Bar */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#FAF8F5] p-3.5 rounded-xl border border-[#E8DFD1]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  openEventDetailModal(detailEvent, detailSearch);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={detailSearch}
                  onChange={(e) => setDetailSearch(e.target.value)}
                  placeholder="Search registration by name, phone, city, or ID..."
                  className="flex-1 px-3 py-1.5 bg-white border border-[#D9CEBD] rounded-lg text-xs"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 bg-[#F3EDE2] border border-[#D9CEBD] rounded-lg text-xs font-serif text-[#2C221E] hover:bg-[#EAE2D5]"
                >
                  Search
                </button>
              </form>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (qrInput.trim()) handleRegistrationCheckIn(qrInput.trim(), "CHECK_IN");
                }}
                className="flex gap-2"
              >
                <div className="relative flex-1">
                  <QrCode className="w-3.5 h-3.5 text-[#C5A059] absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder="Scan or enter QR Registration ID (e.g. ARCE-...)"
                    className="w-full pl-8 pr-3 py-1.5 bg-white border border-[#D9CEBD] rounded-lg text-xs font-mono"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!qrInput.trim()}
                  className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-serif hover:bg-emerald-700 disabled:opacity-40"
                >
                  QR Check-In
                </button>
              </form>
            </div>

            {/* Registrations Table */}
            <div>
              <h4 className="font-serif text-sm font-bold text-[#2C221E] mb-2">
                Registrations ({detailRegistrations.length})
              </h4>
              <div className="border border-[#E8DFD1] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8F5] text-[#8C7A6B] font-mono uppercase text-[10px] border-b border-[#E8DFD1]">
                    <tr>
                      <th className="py-2.5 px-3">ID / Name</th>
                      <th className="py-2.5 px-3">Phone & City</th>
                      <th className="py-2.5 px-3">Leader</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3">Check-In Details</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE1]">
                    {detailLoading ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-[#8C7A6B]">Loading registrations...</td>
                      </tr>
                    ) : detailRegistrations.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-[#8C7A6B]">No registrations found.</td>
                      </tr>
                    ) : (
                      detailRegistrations.map((reg) => (
                        <tr key={reg.id} className="hover:bg-[#FAF8F5]">
                          <td className="py-2.5 px-3">
                            <strong className="text-[#2C221E] block">{reg.participantName}</strong>
                            <span className="text-[10px] font-mono text-[#8B263E]">{reg.registrationNumber}</span>
                            {reg.attendeeCount > 1 && (
                              <span className="ml-1.5 text-[10px] text-[#6B5A4E]">({reg.attendeeCount} pax)</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-[#5A453A]">
                            <div>{reg.contactPhone}</div>
                            <div className="text-[11px] text-[#8C7A6B]">{reg.city || reg.supporter?.city || "—"}</div>
                          </td>
                          <td className="py-2.5 px-3 text-[#5A453A]">
                            {reg.supporter?.leaderLinks?.[0]?.leaderNode?.supporter?.displayName || (
                              <span className="text-[#8C7A6B] italic">Direct / Unassigned</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                                reg.status === "ATTENDED"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : reg.status === "CONFIRMED"
                                  ? "bg-amber-100 text-amber-800"
                                  : reg.status === "CANCELLED"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-slate-100 text-slate-800"
                              }`}
                            >
                              {reg.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-[#5A453A]">
                            {reg.checkedInAt ? (
                              <div>
                                <div className="text-emerald-700 font-medium">
                                  {new Date(reg.checkedInAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                                </div>
                                <div className="text-[10px] text-[#8C7A6B]">
                                  by {reg.checkedInBy?.email || "Admin"}
                                </div>
                              </div>
                            ) : (
                              <span className="text-[#8C7A6B]">Not checked in</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            {reg.status !== "CANCELLED" && reg.status !== "ATTENDED" && (
                              <button
                                onClick={() => handleRegistrationCheckIn(reg.id, "CHECK_IN")}
                                className="px-2.5 py-1 bg-emerald-600 text-white rounded text-[11px] hover:bg-emerald-700"
                              >
                                Check In
                              </button>
                            )}
                            {reg.status === "ATTENDED" && (
                              <button
                                onClick={() => handleRegistrationCheckIn(reg.id, "UNDO")}
                                className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded text-[11px] hover:bg-slate-200"
                              >
                                Undo Check-In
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

            {/* Event Volunteers Summary */}
            <div>
              <h4 className="font-serif text-sm font-bold text-[#2C221E] mb-2">
                Event Volunteers ({volunteers.filter((v) => v.eventId === detailEvent.id).length})
              </h4>
              <div className="border border-[#E8DFD1] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF8F5] text-[#8C7A6B] font-mono uppercase text-[10px] border-b border-[#E8DFD1]">
                    <tr>
                      <th className="py-2 px-3">Volunteer</th>
                      <th className="py-2 px-3">Seva Role</th>
                      <th className="py-2 px-3 text-center">Status</th>
                      <th className="py-2 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE1]">
                    {volunteers.filter((v) => v.eventId === detailEvent.id).length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-[#8C7A6B]">No volunteers for this event yet.</td>
                      </tr>
                    ) : (
                      volunteers
                        .filter((v) => v.eventId === detailEvent.id)
                        .map((v) => (
                          <tr key={v.id}>
                            <td className="py-2 px-3">
                              <strong className="text-[#2C221E]">{v.volunteerName}</strong>
                              <span className="block text-[11px] text-[#8C7A6B]">{v.contactPhone}</span>
                            </td>
                            <td className="py-2 px-3 text-[#8B263E] font-medium">{v.sevaArea}</td>
                            <td className="py-2 px-3 text-center">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#F3EDE2] text-[#2C221E]">
                                {v.status}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {v.status === "ENROLLED" && (
                                  <>
                                    <button
                                      onClick={() => handleVolunteerStatusUpdate(v.id, "ASSIGNED")}
                                      className="px-2 py-0.5 bg-amber-600 text-white rounded text-[10px]"
                                    >
                                      Approve
                                    </button>
                                    <button
                                      onClick={() => handleVolunteerStatusUpdate(v.id, "CANCELLED")}
                                      className="px-2 py-0.5 bg-rose-100 text-rose-800 rounded text-[10px]"
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}
                                {v.status !== "CHECKED_IN" && v.status !== "COMPLETED" && v.status !== "CANCELLED" && (
                                  <button
                                    onClick={() => handleVolunteerStatusUpdate(v.id, "CHECKED_IN")}
                                    className="px-2 py-0.5 bg-emerald-600 text-white rounded text-[10px]"
                                  >
                                    Check In
                                  </button>
                                )}
                                {v.status === "CHECKED_IN" && (
                                  <button
                                    onClick={() => handleVolunteerStatusUpdate(v.id, "ASSIGNED", true)}
                                    className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px]"
                                  >
                                    Undo
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
