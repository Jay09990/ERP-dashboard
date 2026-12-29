"use client";

import { toDateInput } from "@/lib/date-input";
import { sortByName } from "@/lib/sort-options";
import { hrmsApi } from "@/features/hrms/api";
import type {
  AttendanceRecord,
  AttendanceSummary,
  Employee,
  HrSettings,
  HrmsAnalytics,
  LeaveRequest,
  LeaveType,
  PayrollRun,
  WorkLocation,
} from "@/features/hrms/schema";
import {
  branchApi,
  departmentApi,
  designationApi,
  shiftApi,
} from "@/features/masters/api";
import { sessionHasPermission } from "@/lib/auth/permissions";
import { FORM_GAP, fluidColumns } from "@/lib/ui/fluid-grid";
import { useSessionStore } from "@/stores/session-store";
import {
  Button,
  DataTable,
  FilterBar,
  StatCard,
  StatusPill,
  confirmDialog,
} from "@altrex/ui";
import {
  CalendarRange,
  Clock,
  Coins,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { AttendanceHeatmap, WhoIsInToday } from "./AttendanceHeatmap";

import { Select } from "@/components/shared/Select";

export type HrmsTab =
  | "overview"
  | "employees"
  | "attendance"
  | "leaves"
  | "payroll"
  | "work-locations"
  | "settings";

const TAB_META: Record<HrmsTab, { title: string; description: string }> = {
  overview: {
    title: "HR Overview",
    description:
      "Headcount, today's attendance, pending leave and payroll at a glance.",
  },
  employees: {
    title: "Employees",
    description:
      "Workforce directory with department, designation and work location.",
  },
  attendance: {
    title: "Attendance",
    description:
      "Daily check-ins, worked hours and this month's attendance summary.",
  },
  leaves: {
    title: "Leave Requests",
    description: "Apply for leave and approve or reject pending requests.",
  },
  payroll: {
    title: "Payroll",
    description: "Generate, review and approve monthly payroll runs.",
  },
  "work-locations": {
    title: "Work Locations",
    description: "Offices and sites used for location-based attendance.",
  },
  settings: {
    title: "HR Settings",
    description:
      "Shift timings, grace minutes, overtime and probation policies.",
  },
};

interface HrmsWorkspaceProps {
  initialTab?: HrmsTab;
}

function formatINR(val?: number | null) {
  if (val == null) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val);
}

function titleCase(text?: string) {
  if (!text) return "—";
  return text
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/** Local calendar date (YYYY-MM-DD); toISOString() would give the UTC date. */
function localDate(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Normalises a date or timestamp to YYYY-MM-DD in local time. */
function toLocalDay(value?: string | null) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : localDate(parsed);
}

/** First array found in a list response, whatever its key. */
function extractList<T>(value: unknown, depth = 0): T[] {
  if (Array.isArray(value)) return value as T[];
  if (!value || typeof value !== "object" || depth > 2) return [];
  for (const nested of Object.values(value)) {
    const list = extractList<T>(nested, depth + 1);
    if (list.length > 0) return list;
  }
  return [];
}

/** A single-object response, unwrapped from { data } / { settings } style envelopes. */
function extractObject<T extends object>(value: unknown, keys: string[]): T {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {} as T;
  }
  const record = value as Record<string, unknown>;
  for (const key of [...keys, "data"]) {
    const nested = record[key];
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      return nested as T;
    }
  }
  return record as T;
}

/** Map of numeric id → display name for a master list. */
function nameLookup(
  rows: Record<string, unknown>[],
  idKeys: string[],
  nameKeys: string[],
) {
  const map = new Map<string, string>();
  for (const row of rows) {
    const id = idKeys.map((k) => row[k]).find((v) => v != null);
    const name = nameKeys.map((k) => row[k]).find((v) => v != null);
    if (id != null && name != null) map.set(String(id), String(name));
  }
  return map;
}

function lookupName(map: Map<string, string>, id: unknown) {
  return id == null || id === "" ? undefined : map.get(String(id));
}

function inclusiveDays(from?: string, to?: string, halfDay?: boolean) {
  if (halfDay) return 0.5;
  if (!from || !to) return undefined;
  const start = new Date(toLocalDay(from));
  const end = new Date(toLocalDay(to));
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return undefined;
  }
  return Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

const monthName = (month: number) =>
  new Date(2000, month - 1, 1).toLocaleString("default", { month: "long" });

const SETTINGS_FIELDS: {
  key: keyof HrSettings;
  label: string;
  type: "text" | "time" | "number";
  step?: string;
}[] = [
  { key: "timezone", label: "Timezone", type: "text" },
  { key: "default_shift_start", label: "Default Shift Start", type: "time" },
  { key: "default_shift_end", label: "Default Shift End", type: "time" },
  {
    key: "standard_daily_hours",
    label: "Standard Daily Hours",
    type: "number",
  },
  { key: "late_grace_minutes", label: "Late Grace Minutes", type: "number" },
  {
    key: "probation_months",
    label: "Probation Period (Months)",
    type: "number",
  },
  { key: "default_notice_days", label: "Notice Period (Days)", type: "number" },
  {
    key: "ot_multiplier",
    label: "Overtime Multiplier",
    type: "number",
    step: "0.1",
  },
];

export function HrmsWorkspace({ initialTab = "overview" }: HrmsWorkspaceProps) {
  const session = useSessionStore((state) => state.session);
  const hasPerm = useCallback(
    (perm: string) =>
      !session ||
      sessionHasPermission(session.permissions, perm, session.isSuperAdmin),
    [session],
  );

  const router = useRouter();
  const activeTab = initialTab;
  const [employeeSearch, setEmployeeSearch] = useState("");
  const [employeeStatusFilter, setEmployeeStatusFilter] = useState("all");

  // Dialog states
  const [isEmployeeDialogOpen, setIsEmployeeDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(
    null,
  );
  const [isAttendanceDialogOpen, setIsAttendanceDialogOpen] = useState(false);
  const [isLeaveDialogOpen, setIsLeaveDialogOpen] = useState(false);
  const [isPayrollDialogOpen, setIsPayrollDialogOpen] = useState(false);
  const [isLocationDialogOpen, setIsLocationDialogOpen] = useState(false);

  // Queries
  const employeesQuery = hrmsApi.useEmployees();
  const attendanceQuery = hrmsApi.useAttendance();
  const attendanceSummaryQuery = hrmsApi.useAttendanceSummary();
  const leaveRequestsQuery = hrmsApi.useLeaveRequests();
  const leaveBalancesQuery = hrmsApi.useLeaveBalances();
  const payrollRunsQuery = hrmsApi.usePayrollRuns();
  const workLocationsQuery = hrmsApi.useWorkLocations();
  const hrSettingsQuery = hrmsApi.useHrSettings();
  const analyticsQuery = hrmsApi.useAnalytics();
  const leaveTypesQuery = hrmsApi.useLeaveTypes();
  const departmentsQuery = departmentApi.useDropdown();
  const designationsQuery = designationApi.useDropdown();
  const branchesQuery = branchApi.useDropdown();
  const shiftsQuery = shiftApi.useDropdown();

  // Mutations
  const createEmployeeMutation = hrmsApi.useCreateEmployee();
  const updateEmployeeMutation = hrmsApi.useUpdateEmployee();
  const deleteEmployeeMutation = hrmsApi.useDeleteEmployee();
  const markAttendanceMutation = hrmsApi.useMarkAttendance();
  const reprocessAttendanceMutation = hrmsApi.useReprocessAttendance();
  const createLeaveMutation = hrmsApi.useCreateLeaveRequest();
  const reviewLeaveMutation = hrmsApi.useReviewLeaveRequest();
  const cancelLeaveMutation = hrmsApi.useCancelLeaveRequest();
  const createPayrollRunMutation = hrmsApi.useCreatePayrollRun();
  const approvePayrollMutation = hrmsApi.useApprovePayroll();
  const createLocationMutation = hrmsApi.useCreateWorkLocation();
  const updateSettingsMutation = hrmsApi.useUpdateHrSettings();

  // Data extraction
  const rawEmployees = employeesQuery.data;
  const employees: Employee[] = useMemo(() => {
    if (Array.isArray(rawEmployees)) return rawEmployees;
    if (rawEmployees && typeof rawEmployees === "object") {
      const rec = rawEmployees as Record<string, unknown>;
      if (Array.isArray(rec.employees)) return rec.employees;
      if (Array.isArray(rec.data)) return rec.data;
    }
    return [];
  }, [rawEmployees]);

  const rawAttendance = attendanceQuery.data;
  const attendanceList: AttendanceRecord[] = useMemo(() => {
    if (Array.isArray(rawAttendance)) return rawAttendance;
    if (rawAttendance && typeof rawAttendance === "object") {
      const rec = rawAttendance as Record<string, unknown>;
      if (Array.isArray(rec.attendance)) return rec.attendance;
      if (Array.isArray(rec.data)) return rec.data;
    }
    return [];
  }, [rawAttendance]);

  const rawLeaves = leaveRequestsQuery.data;
  const leaveRequests: LeaveRequest[] = useMemo(() => {
    if (Array.isArray(rawLeaves)) return rawLeaves;
    if (rawLeaves && typeof rawLeaves === "object") {
      const rec = rawLeaves as Record<string, unknown>;
      if (Array.isArray(rec.leaveRequests)) return rec.leaveRequests;
      if (Array.isArray(rec.data)) return rec.data;
    }
    return [];
  }, [rawLeaves]);

  const rawPayroll = payrollRunsQuery.data;
  const payrollRuns: PayrollRun[] = useMemo(() => {
    if (Array.isArray(rawPayroll)) return rawPayroll;
    if (rawPayroll && typeof rawPayroll === "object") {
      const rec = rawPayroll as Record<string, unknown>;
      if (Array.isArray(rec.payrollRuns)) return rec.payrollRuns;
      if (Array.isArray(rec.data)) return rec.data;
    }
    return [];
  }, [rawPayroll]);

  const rawLocations = workLocationsQuery.data;
  const workLocations: WorkLocation[] = useMemo(() => {
    if (Array.isArray(rawLocations)) return rawLocations;
    if (rawLocations && typeof rawLocations === "object") {
      const rec = rawLocations as Record<string, unknown>;
      if (Array.isArray(rec.workLocations)) return rec.workLocations;
      if (Array.isArray(rec.data)) return rec.data;
    }
    return [];
  }, [rawLocations]);

  // Reference data from masters / HRMS setup (no hard-coded fallbacks)
  const leaveTypes = useMemo(
    () =>
      extractList<LeaveType>(leaveTypesQuery.data).filter(
        (t) => t.is_active !== false,
      ),
    [leaveTypesQuery.data],
  );
  const departments = useMemo(
    () => extractList<Record<string, unknown>>(departmentsQuery.data),
    [departmentsQuery.data],
  );
  const designations = useMemo(
    () => extractList<Record<string, unknown>>(designationsQuery.data),
    [designationsQuery.data],
  );
  const branches = useMemo(
    () => extractList<Record<string, unknown>>(branchesQuery.data),
    [branchesQuery.data],
  );
  const shifts = useMemo(
    () => extractList<Record<string, unknown>>(shiftsQuery.data),
    [shiftsQuery.data],
  );
  const departmentNames = useMemo(
    () =>
      nameLookup(
        departments,
        ["department_id", "id"],
        ["department_name", "name"],
      ),
    [departments],
  );
  const designationNames = useMemo(
    () =>
      nameLookup(
        designations,
        ["designation_id", "id"],
        ["designation_name", "name"],
      ),
    [designations],
  );
  const branchNames = useMemo(
    () => nameLookup(branches, ["branch_id", "id"], ["branch_name", "name"]),
    [branches],
  );
  const shiftNames = useMemo(
    () => nameLookup(shifts, ["shift_id", "id"], ["shift_name", "name"]),
    [shifts],
  );
  const locationNames = useMemo(
    () =>
      nameLookup(
        workLocations as unknown as Record<string, unknown>[],
        ["location_id", "work_location_id", "id"],
        ["location_name", "name"],
      ),
    [workLocations],
  );
  const leaveTypeNames = useMemo(
    () =>
      nameLookup(
        leaveTypes as unknown as Record<string, unknown>[],
        ["leave_type_id", "id"],
        ["name", "leave_type_name"],
      ),
    [leaveTypes],
  );
  const employeeNames = useMemo(
    () =>
      new Map(
        employees.map((e) => [
          String(e.employee_id ?? e.employeeId ?? e.id),
          `${e.first_name ?? e.firstName ?? ""} ${e.last_name ?? e.lastName ?? ""}`.trim(),
        ]),
      ),
    [employees],
  );

  const employeeLabel = (id?: number | null, name?: string) =>
    name ??
    lookupName(employeeNames, id) ??
    (id != null ? `Employee #${id}` : "—");

  const departmentOf = (emp: Employee) =>
    emp.department_name ??
    lookupName(departmentNames, emp.department_id ?? emp.departmentId) ??
    "—";
  const designationOf = (emp: Employee) =>
    emp.designation_name ??
    lookupName(designationNames, emp.designation_id ?? emp.designationId) ??
    "—";
  const locationOf = (emp: Employee) =>
    emp.workLocation ??
    lookupName(locationNames, emp.work_location_id) ??
    emp.branch_name ??
    lookupName(branchNames, emp.branch_id ?? emp.branchId) ??
    "—";

  const analytics = useMemo(
    () => extractObject<HrmsAnalytics>(analyticsQuery.data, ["analytics"]),
    [analyticsQuery.data],
  );

  // Attendance KPIs: server summary when provided, else computed from this month's logs.
  const attendanceStats = useMemo(() => {
    const summary = extractObject<AttendanceSummary>(
      attendanceSummaryQuery.data,
      ["summary", "attendanceSummary"],
    );
    const monthPrefix = localDate().slice(0, 7);
    const thisMonth = attendanceList.filter((a) =>
      toLocalDay(a.date).startsWith(monthPrefix),
    );
    const computedHours = thisMonth.reduce(
      (sum, a) => sum + (Number(a.worked_hours) || 0),
      0,
    );
    return {
      present:
        summary.present_days ??
        thisMonth.filter((a) => a.status === "present" || a.status === "late")
          .length,
      workedHours: summary.worked_hours ?? computedHours,
      late:
        summary.late_marks ??
        thisMonth.filter((a) => a.status === "late").length,
      overtime: summary.overtime_hours,
    };
  }, [attendanceSummaryQuery.data, attendanceList]);

  const today = localDate();
  const presentToday =
    analytics.present_today ??
    attendanceList.filter(
      (a) =>
        toLocalDay(a.date) === today &&
        (a.status === "present" || a.status === "late"),
    ).length;
  const pendingLeaves =
    analytics.pending_leave_requests ??
    leaveRequests.filter((l) => l.status === "pending").length;
  const activeEmployees =
    analytics.active_employees ??
    employees.filter((e) => e.status === "active").length;
  const latestPayroll = useMemo(
    () =>
      [...payrollRuns].sort(
        (a, b) => b.year * 12 + b.month - (a.year * 12 + a.month),
      )[0],
    [payrollRuns],
  );

  // HR settings: loaded from the server, edited locally, saved with PUT.
  const serverSettings = useMemo(
    () =>
      extractObject<HrSettings>(hrSettingsQuery.data, [
        "settings",
        "hrSettings",
      ]),
    [hrSettingsQuery.data],
  );
  const [settingsDraft, setSettingsDraft] = useState<Partial<HrSettings>>({});
  const [settingsMessage, setSettingsMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const settingValue = (key: keyof HrSettings) => {
    const value =
      key in settingsDraft ? settingsDraft[key] : serverSettings[key];
    if (value == null) return "";
    const text = String(value);
    // Server may return HH:MM:SS; time inputs need HH:MM.
    return /^\d{2}:\d{2}:\d{2}$/.test(text) ? text.slice(0, 5) : text;
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsMessage(null);
    const body: Partial<HrSettings> = {};
    for (const field of SETTINGS_FIELDS) {
      if (!(field.key in settingsDraft)) continue;
      const raw = settingsDraft[field.key];
      (body as Record<string, unknown>)[field.key] =
        field.type === "number" ? Number(raw) : raw;
    }
    if (Object.keys(body).length === 0) {
      setSettingsMessage({ tone: "success", text: "No changes to save." });
      return;
    }
    try {
      await updateSettingsMutation.mutateAsync(body);
      setSettingsDraft({});
      setSettingsMessage({ tone: "success", text: "HR settings saved." });
    } catch (error) {
      setSettingsMessage({
        tone: "error",
        text:
          (error as { message?: string })?.message ??
          "Could not save HR settings.",
      });
    }
  };

  const emptyEmployeeForm = (): Partial<Employee> => ({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    gender: "male",
    employee_category: "staff",
    employment_type: "permanent",
    status: "active",
    joining_date: localDate(),
  });

  // Form states for modals
  const [empForm, setEmpForm] = useState<Partial<Employee>>(emptyEmployeeForm);

  const [attForm, setAttForm] = useState({
    employee_id: "",
    date: localDate(),
    status: "present",
    worked_hours: "" as number | "",
    remarks: "",
  });

  const [leaveForm, setLeaveForm] = useState({
    leave_type_id: "",
    start_date: localDate(),
    end_date: localDate(),
    reason: "",
    is_half_day: false,
  });

  const [payrollForm, setPayrollForm] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
  });

  const [locForm, setLocForm] = useState<Partial<WorkLocation>>({
    location_name: "",
    location_type: "office",
    address: "",
    radius_meters: 200,
    is_active: true,
  });

  // Filtered employees
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      const name =
        `${emp.first_name ?? emp.firstName ?? ""} ${emp.last_name ?? emp.lastName ?? ""}`.toLowerCase();
      const email = (emp.email ?? "").toLowerCase();
      const phone = emp.phone ?? "";
      const matchesSearch =
        name.includes(employeeSearch.toLowerCase()) ||
        email.includes(employeeSearch.toLowerCase()) ||
        phone.includes(employeeSearch);
      const matchesStatus =
        employeeStatusFilter === "all" ||
        emp.status?.toLowerCase() === employeeStatusFilter.toLowerCase();
      return matchesSearch && matchesStatus;
    });
  }, [employees, employeeSearch, employeeStatusFilter]);

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedEmployee) {
      const id =
        selectedEmployee.employee_id ??
        selectedEmployee.employeeId ??
        selectedEmployee.id;
      if (id) {
        await updateEmployeeMutation.mutateAsync({ id, body: empForm });
      }
    } else {
      await createEmployeeMutation.mutateAsync(empForm);
    }
    setIsEmployeeDialogOpen(false);
    setSelectedEmployee(null);
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    const { worked_hours, ...rest } = attForm;
    await markAttendanceMutation.mutateAsync({
      ...rest,
      employee_id: Number(attForm.employee_id),
      ...(worked_hours === "" ? {} : { worked_hours: Number(worked_hours) }),
    });
    setIsAttendanceDialogOpen(false);
  };

  const handleSaveLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    await createLeaveMutation.mutateAsync({
      ...leaveForm,
      leave_type_id: Number(leaveForm.leave_type_id),
    });
    setIsLeaveDialogOpen(false);
  };

  const handleSavePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    await createPayrollRunMutation.mutateAsync(payrollForm);
    setIsPayrollDialogOpen(false);
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    await createLocationMutation.mutateAsync(locForm);
    setIsLocationDialogOpen(false);
  };

  return (
    <div className="altrex-workspace-container" style={{ padding: "1.5rem" }}>
      {/* Header */}
      <header className="altrex-page-header hrms-page-header">
        <div>
          <span className="dashboard-eyebrow">HUMAN RESOURCES</span>
          <h1>{TAB_META[activeTab].title}</h1>
          <p>{TAB_META[activeTab].description}</p>
        </div>
        <div
          className="hrms-header-actions"
          style={{ display: "flex", gap: "0.5rem" }}
        >
          {activeTab === "employees" && (
            <Button
              onClick={() => {
                setSelectedEmployee(null);
                setEmpForm(emptyEmployeeForm());
                setIsEmployeeDialogOpen(true);
              }}
            >
              <Plus size={16} style={{ marginRight: "0.375rem" }} /> Add
              Employee
            </Button>
          )}
          {activeTab === "attendance" && (
            <>
              <Button
                variant="outline"
                onClick={() =>
                  reprocessAttendanceMutation.mutate({
                    from: `${localDate().slice(0, 7)}-01`,
                    to: localDate(),
                  })
                }
              >
                <RefreshCw size={16} style={{ marginRight: "0.375rem" }} />{" "}
                Reprocess
              </Button>
              <Button
                onClick={() => {
                  setAttForm({
                    employee_id: "",
                    date: localDate(),
                    status: "present",
                    worked_hours: "",
                    remarks: "",
                  });
                  setIsAttendanceDialogOpen(true);
                }}
              >
                <Clock size={16} style={{ marginRight: "0.375rem" }} /> Mark
                Attendance
              </Button>
            </>
          )}
          {activeTab === "leaves" && (
            <Button
              onClick={() => {
                setLeaveForm({
                  leave_type_id: String(
                    leaveTypes[0]?.leave_type_id ?? leaveTypes[0]?.id ?? "",
                  ),
                  start_date: localDate(),
                  end_date: localDate(),
                  reason: "",
                  is_half_day: false,
                });
                setIsLeaveDialogOpen(true);
              }}
            >
              <CalendarRange size={16} style={{ marginRight: "0.375rem" }} />{" "}
              Apply Leave
            </Button>
          )}
          {activeTab === "payroll" && (
            <Button onClick={() => setIsPayrollDialogOpen(true)}>
              <Coins size={16} style={{ marginRight: "0.375rem" }} /> Generate
              Payroll Run
            </Button>
          )}
          {activeTab === "work-locations" && (
            <Button onClick={() => setIsLocationDialogOpen(true)}>
              <MapPin size={16} style={{ marginRight: "0.375rem" }} /> Add Work
              Location
            </Button>
          )}
        </div>
      </header>

      {/* KPI Stat Cards */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns:
            "repeat(auto-fit, minmax(min(100%, 12.5rem), 1fr))",
          gap: "1rem",
          marginBottom: "1.5rem",
        }}
      >
        <StatCard
          label="Total Employees"
          value={String(employees.length)}
          detail={`${activeEmployees} active`}
        />
        <StatCard
          label="Present Today"
          value={String(presentToday)}
          detail={
            analytics.on_leave_today != null
              ? `${analytics.on_leave_today} on leave today`
              : `Check-ins for ${today}`
          }
        />
        <StatCard
          label="Pending Leaves"
          value={String(pendingLeaves)}
          detail="Awaiting HR approval"
        />
        <StatCard
          label="Payroll Runs"
          value={String(payrollRuns.length)}
          detail={
            latestPayroll
              ? `Latest (${monthName(latestPayroll.month)} ${latestPayroll.year}): ${formatINR(latestPayroll.total_net ?? latestPayroll.totalNet)}`
              : "No payroll runs"
          }
        />
      </section>

      {/* TAB: OVERVIEW */}
      {activeTab === "overview" && (
        <section className="altrex-card whos-in-card">
          <h2>Who's in today</h2>
          <WhoIsInToday employees={employees} />
        </section>
      )}

      {activeTab === "overview" && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: fluidColumns(2),
            gap: FORM_GAP,
          }}
        >
          {/* Recent Employees */}
          <section
            className="altrex-card"
            style={{
              padding: "1.25rem",
              border: "1px solid var(--border)",
              borderRadius: "0.5rem",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "1rem",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: "bold" }}>
                Recent Employees
              </h3>
              <Button
                variant="outline"
                onClick={() => router.push("/hrms/employees")}
              >
                View All
              </Button>
            </div>
            <div className="altrex-table-wrap">
              <table className="altrex-table" style={{ width: "100%" }}>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Department</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.slice(0, 5).map((emp, i) => (
                    <tr key={emp.employee_id ?? emp.id ?? i}>
                      <td>
                        <strong>
                          {emp.first_name ?? emp.firstName}{" "}
                          {emp.last_name ?? emp.lastName}
                        </strong>
                        <div
                          style={{
                            fontSize: "0.8125rem",
                            color: "var(--muted-foreground)",
                          }}
                        >
                          {emp.email}
                        </div>
                      </td>
                      <td>{departmentOf(emp)}</td>
                      <td>
                        <StatusPill status={emp.status} />
                      </td>
                    </tr>
                  ))}
                  {employees.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        style={{ textAlign: "center", padding: "1rem" }}
                      >
                        No employees recorded.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Pending Leave Requests */}
          <section
            className="altrex-card"
            style={{
              padding: "1.25rem",
              border: "1px solid var(--border)",
              borderRadius: "0.5rem",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "1rem",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "1rem", fontWeight: "bold" }}>
                Pending Leaves
              </h3>
              <Button
                variant="outline"
                onClick={() => router.push("/hrms/leaves")}
              >
                Manage Leaves
              </Button>
            </div>
            <div className="altrex-table-wrap">
              <table className="altrex-table" style={{ width: "100%" }}>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Dates</th>
                    <th>Reason</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {leaveRequests
                    .filter((req) => req.status === "pending")
                    .slice(0, 5)
                    .map((req, i) => (
                      <tr key={req.leave_id ?? req.id ?? i}>
                        <td>
                          {employeeLabel(
                            req.employee_id ?? req.employeeId,
                            req.employee_name,
                          )}
                        </td>
                        <td>
                          {req.start_date ?? req.fromDate} to{" "}
                          {req.end_date ?? req.toDate}
                        </td>
                        <td>{req.reason ?? "—"}</td>
                        <td>
                          <StatusPill status={req.status} />
                        </td>
                      </tr>
                    ))}
                  {pendingLeaves === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        style={{ textAlign: "center", padding: "1rem" }}
                      >
                        No pending leaves.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB: EMPLOYEES */}
      {activeTab === "employees" && (
        <section
          className="altrex-card"
          style={{
            padding: "1.25rem",
            border: "1px solid var(--border)",
            borderRadius: "0.5rem",
          }}
        >
          <FilterBar>
            <div style={{ display: "flex", gap: "0.75rem", width: "100%" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.5rem",
                  flex: 1,
                  background: "var(--background)",
                  padding: "0.375rem 0.75rem",
                  borderRadius: "0.375rem",
                  border: "1px solid var(--border)",
                }}
              >
                <Search size={16} color="var(--muted-foreground)" />
                <input
                  type="text"
                  placeholder="Search by name, email or phone..."
                  value={employeeSearch}
                  onChange={(e) => setEmployeeSearch(e.target.value)}
                  style={{
                    border: "none",
                    background: "transparent",
                    outline: "none",
                    width: "100%",
                  }}
                />
              </div>
              <Select
                className="altrex-input"
                style={{ width: "min(100%, 11.25rem)" }}
                value={employeeStatusFilter}
                onChange={(e) => setEmployeeStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="terminated">Terminated</option>
                <option value="resigned">Resigned</option>
              </Select>
            </div>
          </FilterBar>

          <div className="altrex-table-wrap" style={{ marginTop: "1rem" }}>
            <table className="altrex-table" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Contact</th>
                  <th>Job Title / Role</th>
                  <th>Location</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((emp, i) => {
                  const id = emp.employee_id ?? emp.employeeId ?? emp.id ?? i;
                  return (
                    <tr key={id}>
                      <td>
                        <strong>
                          {emp.first_name ?? emp.firstName}{" "}
                          {emp.last_name ?? emp.lastName}
                        </strong>
                        <div
                          style={{
                            fontSize: "0.8125rem",
                            color: "var(--muted-foreground)",
                          }}
                        >
                          Joining:{" "}
                          {toLocalDay(emp.joining_date ?? emp.joiningDate) ||
                            "—"}
                        </div>
                      </td>
                      <td>
                        <div>{emp.email}</div>
                        <small style={{ color: "var(--muted-foreground)" }}>
                          {emp.phone}
                        </small>
                      </td>
                      <td>
                        <div>{designationOf(emp)}</div>
                        <small style={{ color: "var(--muted-foreground)" }}>
                          {departmentOf(emp)}
                        </small>
                      </td>
                      <td>{locationOf(emp)}</td>
                      <td>{titleCase(emp.employee_category)}</td>
                      <td>
                        <StatusPill status={emp.status} />
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "0.375rem" }}>
                          <Button
                            variant="outline"
                            onClick={() => {
                              setSelectedEmployee(emp);
                              setEmpForm({
                                ...emp,
                                joining_date:
                                  toDateInput(
                                    emp.joining_date ?? emp.joiningDate,
                                  ) || undefined,
                              });
                              setIsEmployeeDialogOpen(true);
                            }}
                          >
                            <Pencil size={14} />
                          </Button>
                          <Button
                            variant="outline"
                            onClick={async () => {
                              if (
                                await confirmDialog({
                                  title: `Delete ${emp.first_name ?? emp.firstName}?`,
                                  destructive: true,
                                })
                              ) {
                                deleteEmployeeMutation.mutate(id);
                              }
                            }}
                          >
                            <Trash2 size={14} color="#ef4444" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredEmployees.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      style={{ textAlign: "center", padding: "1.5rem" }}
                    >
                      No employees match your search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: ATTENDANCE */}
      {activeTab === "attendance" && (
        <section
          className="altrex-card"
          style={{
            padding: "1.25rem",
            border: "1px solid var(--border)",
            borderRadius: "0.5rem",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(100%, 11.25rem), 1fr))",
              gap: "0.75rem",
              marginBottom: "1rem",
            }}
          >
            <div
              style={{
                padding: "0.75rem",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                background: "var(--card)",
              }}
            >
              <div
                style={{
                  fontSize: "0.8125rem",
                  color: "var(--muted-foreground)",
                }}
              >
                Present Days (this month)
              </div>
              <strong style={{ fontSize: "1.25rem" }}>
                {attendanceStats.present}
              </strong>
            </div>
            <div
              style={{
                padding: "0.75rem",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                background: "var(--card)",
              }}
            >
              <div
                style={{
                  fontSize: "0.8125rem",
                  color: "var(--muted-foreground)",
                }}
              >
                Worked Hours
              </div>
              <strong style={{ fontSize: "1.25rem" }}>
                {Math.round(attendanceStats.workedHours * 10) / 10} hrs
              </strong>
            </div>
            <div
              style={{
                padding: "0.75rem",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                background: "var(--card)",
              }}
            >
              <div
                style={{
                  fontSize: "0.8125rem",
                  color: "var(--muted-foreground)",
                }}
              >
                Late Marks
              </div>
              <strong style={{ fontSize: "1.25rem" }}>
                {attendanceStats.late}
              </strong>
            </div>
            <div
              style={{
                padding: "0.75rem",
                border: "1px solid var(--border)",
                borderRadius: "0.375rem",
                background: "var(--card)",
              }}
            >
              <div
                style={{
                  fontSize: "0.8125rem",
                  color: "var(--muted-foreground)",
                }}
              >
                Overtime Hours
              </div>
              <strong style={{ fontSize: "1.25rem" }}>
                {attendanceStats.overtime == null
                  ? "—"
                  : `${attendanceStats.overtime} hrs`}
              </strong>
            </div>
          </div>

          <AttendanceHeatmap employees={employees} />

          <h3 className="hrms-subhead">Attendance log</h3>
          <div className="altrex-table-wrap">
            <table className="altrex-table" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Date</th>
                  <th>Punch In</th>
                  <th>Punch Out</th>
                  <th>Worked Hours</th>
                  <th>Status</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {attendanceList.map((att, i) => (
                  <tr key={att.attendance_id ?? att.id ?? i}>
                    <td>
                      {employeeLabel(
                        att.employee_id ?? att.employeeId,
                        att.employee_name ?? att.employeeName,
                      )}
                    </td>
                    <td>{toLocalDay(att.date)}</td>
                    <td>{att.check_in ?? att.checkIn ?? "—"}</td>
                    <td>{att.check_out ?? att.checkOut ?? "—"}</td>
                    <td>
                      {att.worked_hours == null
                        ? "—"
                        : `${att.worked_hours} hrs`}
                    </td>
                    <td>
                      <StatusPill status={att.status} />
                    </td>
                    <td>{att.remarks ?? att.notes ?? "—"}</td>
                  </tr>
                ))}
                {attendanceList.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      style={{ textAlign: "center", padding: "1.5rem" }}
                    >
                      No attendance logs recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: LEAVES */}
      {activeTab === "leaves" && (
        <section
          className="altrex-card"
          style={{
            padding: "1.25rem",
            border: "1px solid var(--border)",
            borderRadius: "0.5rem",
          }}
        >
          <h3
            style={{
              fontSize: "1rem",
              fontWeight: "bold",
              marginBottom: "0.75rem",
            }}
          >
            Leave Requests
          </h3>
          <div className="altrex-table-wrap">
            <table className="altrex-table" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Type</th>
                  <th>From Date</th>
                  <th>To Date</th>
                  <th>Days</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {leaveRequests.map((req, i) => {
                  const id = req.leave_id ?? req.leaveRequestId ?? req.id ?? i;
                  return (
                    <tr key={id}>
                      <td>
                        {employeeLabel(
                          req.employee_id ?? req.employeeId,
                          req.employee_name,
                        )}
                      </td>
                      <td>
                        {req.leave_type_name ??
                          req.leaveType ??
                          lookupName(leaveTypeNames, req.leave_type_id) ??
                          "—"}
                      </td>
                      <td>{toLocalDay(req.start_date ?? req.fromDate)}</td>
                      <td>{toLocalDay(req.end_date ?? req.toDate)}</td>
                      <td>
                        {req.days ??
                          inclusiveDays(
                            req.start_date ?? req.fromDate,
                            req.end_date ?? req.toDate,
                            req.is_half_day,
                          ) ??
                          "—"}
                      </td>
                      <td>{req.reason ?? "—"}</td>
                      <td>
                        <StatusPill status={req.status} />
                      </td>
                      <td>
                        {req.status === "pending" && (
                          <div style={{ display: "flex", gap: "0.375rem" }}>
                            <Button
                              onClick={() =>
                                reviewLeaveMutation.mutate({
                                  id,
                                  decision: "approved",
                                  remarks: "Approved by HR",
                                })
                              }
                            >
                              Approve
                            </Button>
                            <Button
                              variant="outline"
                              onClick={() =>
                                reviewLeaveMutation.mutate({
                                  id,
                                  decision: "rejected",
                                  remarks: "Rejected by HR",
                                })
                              }
                            >
                              Reject
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {leaveRequests.length === 0 && (
                  <tr>
                    <td
                      colSpan={8}
                      style={{ textAlign: "center", padding: "1.5rem" }}
                    >
                      No leave requests recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: PAYROLL */}
      {activeTab === "payroll" && (
        <section
          className="altrex-card"
          style={{
            padding: "1.25rem",
            border: "1px solid var(--border)",
            borderRadius: "0.5rem",
          }}
        >
          <h3
            style={{
              fontSize: "1rem",
              fontWeight: "bold",
              marginBottom: "0.75rem",
            }}
          >
            Monthly Payroll Runs
          </h3>
          <div className="altrex-table-wrap">
            <table className="altrex-table" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Gross Wages</th>
                  <th>Total Deductions</th>
                  <th>Net Disbursed</th>
                  <th>Employees</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {payrollRuns.map((run, i) => {
                  const id = run.payroll_id ?? run.payrollId ?? run.id ?? i;
                  return (
                    <tr key={id}>
                      <td>
                        <strong>
                          {monthName(run.month)} {run.year}
                        </strong>
                      </td>
                      <td>{formatINR(run.total_gross ?? run.totalGross)}</td>
                      <td>
                        {formatINR(run.total_deductions ?? run.totalDeductions)}
                      </td>
                      <td>
                        <strong>
                          {formatINR(run.total_net ?? run.totalNet)}
                        </strong>
                      </td>
                      <td>{run.employee_count ?? "—"}</td>
                      <td>
                        <StatusPill status={run.status} />
                      </td>
                      <td>
                        {run.status === "draft" && (
                          <Button
                            onClick={() => approvePayrollMutation.mutate(id)}
                          >
                            Approve Run
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {payrollRuns.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      style={{ textAlign: "center", padding: "1.5rem" }}
                    >
                      No payroll runs generated.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: WORK LOCATIONS */}
      {activeTab === "work-locations" && (
        <section
          className="altrex-card"
          style={{
            padding: "1.25rem",
            border: "1px solid var(--border)",
            borderRadius: "0.5rem",
          }}
        >
          <div className="altrex-table-wrap">
            <table className="altrex-table" style={{ width: "100%" }}>
              <thead>
                <tr>
                  <th>Location Name</th>
                  <th>Type</th>
                  <th>Address</th>
                  <th>Geo Fence (Radius)</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {workLocations.map((loc, i) => (
                  <tr key={loc.location_id ?? loc.id ?? i}>
                    <td>
                      <strong>{loc.location_name}</strong>
                    </td>
                    <td>{titleCase(loc.location_type)}</td>
                    <td>{loc.address ?? "—"}</td>
                    <td>
                      {loc.radius_meters == null
                        ? "—"
                        : `${loc.radius_meters} meters`}
                    </td>
                    <td>
                      <StatusPill
                        status={loc.is_active ? "active" : "inactive"}
                      />
                    </td>
                  </tr>
                ))}
                {workLocations.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      style={{ textAlign: "center", padding: "1.5rem" }}
                    >
                      No work locations added yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB: SETTINGS */}
      {activeTab === "settings" && (
        <section
          className="altrex-card"
          style={{
            padding: "1.5rem",
            border: "1px solid var(--border)",
            borderRadius: "0.5rem",
            maxWidth: "50rem",
          }}
        >
          <h3
            style={{
              fontSize: "1.125rem",
              fontWeight: "bold",
              marginBottom: "1rem",
            }}
          >
            HR Company Settings & Policies
          </h3>
          {hrSettingsQuery.isLoading ? (
            <p style={{ color: "var(--muted-foreground)" }}>
              Loading HR settings…
            </p>
          ) : hrSettingsQuery.isError ? (
            <p role="alert" style={{ color: "#ef4444" }}>
              Could not load HR settings from the server.
            </p>
          ) : (
            <form
              onSubmit={handleSaveSettings}
              style={{
                display: "grid",
                gridTemplateColumns: fluidColumns(2),
                gap: FORM_GAP,
              }}
            >
              {SETTINGS_FIELDS.map((field) => (
                <label key={field.key} className="altrex-field">
                  <span>{field.label}</span>
                  <input
                    className="altrex-input"
                    type={field.type}
                    step={field.step}
                    value={settingValue(field.key)}
                    placeholder="Not set"
                    onChange={(e) => {
                      setSettingsMessage(null);
                      setSettingsDraft({
                        ...settingsDraft,
                        [field.key]: e.target.value,
                      });
                    }}
                  />
                </label>
              ))}
              <div
                style={{
                  gridColumn: "1 / -1",
                  marginTop: "0.75rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <Button
                  type="submit"
                  disabled={updateSettingsMutation.isPending}
                >
                  {updateSettingsMutation.isPending
                    ? "Saving…"
                    : "Save HR Settings"}
                </Button>
                {settingsMessage && (
                  <span
                    role={settingsMessage.tone === "error" ? "alert" : "status"}
                    style={{
                      fontSize: "0.875rem",
                      color:
                        settingsMessage.tone === "error"
                          ? "#ef4444"
                          : "var(--muted-foreground)",
                    }}
                  >
                    {settingsMessage.text}
                  </span>
                )}
              </div>
            </form>
          )}
        </section>
      )}

      {/* DIALOG: ADD/EDIT EMPLOYEE */}
      {isEmployeeDialogOpen && (
        <div
          className="altrex-dialog-overlay"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
          }}
        >
          <div
            className="altrex-dialog"
            style={{
              background: "var(--background)",
              borderRadius: "0.5rem",
              padding: "1.5rem",
              width: "100%",
              maxWidth: "37.5rem",
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <h3
              style={{
                fontSize: "1.125rem",
                fontWeight: "bold",
                marginBottom: "1rem",
              }}
            >
              {selectedEmployee ? "Edit Employee" : "Add New Employee"}
            </h3>
            <form onSubmit={handleSaveEmployee}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: fluidColumns(2),
                  gap: FORM_GAP,
                }}
              >
                <label className="altrex-field">
                  <span>First Name *</span>
                  <input
                    className="altrex-input"
                    required
                    value={empForm.first_name ?? empForm.firstName ?? ""}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, first_name: e.target.value })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Last Name *</span>
                  <input
                    className="altrex-input"
                    required
                    value={empForm.last_name ?? empForm.lastName ?? ""}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, last_name: e.target.value })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Email *</span>
                  <input
                    className="altrex-input"
                    type="email"
                    required
                    value={empForm.email ?? ""}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, email: e.target.value })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Phone *</span>
                  <input
                    className="altrex-input"
                    required
                    value={empForm.phone ?? ""}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, phone: e.target.value })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Category</span>
                  <Select
                    className="altrex-input"
                    value={empForm.employee_category ?? "staff"}
                    onChange={(e) =>
                      setEmpForm({
                        ...empForm,
                        employee_category: e.target.value,
                      })
                    }
                  >
                    <option value="staff">Staff</option>
                    <option value="worker">Worker / Labour</option>
                  </Select>
                </label>
                <label className="altrex-field">
                  <span>Employment Type</span>
                  <Select
                    className="altrex-input"
                    value={
                      empForm.employment_type ??
                      empForm.employmentType ??
                      "permanent"
                    }
                    onChange={(e) =>
                      setEmpForm({
                        ...empForm,
                        employment_type: e.target.value,
                      })
                    }
                  >
                    <option value="permanent">Permanent</option>
                    <option value="probation">Probation</option>
                    <option value="contract">Contract</option>
                    <option value="internship">Internship</option>
                  </Select>
                </label>
                <label className="altrex-field">
                  <span>Joining Date</span>
                  <input
                    className="altrex-input"
                    type="date"
                    value={empForm.joining_date ?? empForm.joiningDate ?? ""}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, joining_date: e.target.value })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Status</span>
                  <Select
                    className="altrex-input"
                    value={empForm.status ?? "active"}
                    onChange={(e) =>
                      setEmpForm({ ...empForm, status: e.target.value })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="terminated">Terminated</option>
                    <option value="resigned">Resigned</option>
                  </Select>
                </label>
                {(
                  [
                    {
                      label: "Department",
                      field: "department_id",
                      alt: "departmentId",
                      rows: departments,
                      idKeys: ["department_id", "id"],
                      nameKeys: ["department_name", "name"],
                      master: "/masters/departments",
                    },
                    {
                      label: "Designation",
                      field: "designation_id",
                      alt: "designationId",
                      rows: designations,
                      idKeys: ["designation_id", "id"],
                      nameKeys: ["designation_name", "name"],
                      master: "/masters/designations",
                    },
                    {
                      label: "Branch",
                      field: "branch_id",
                      alt: "branchId",
                      rows: branches,
                      idKeys: ["branch_id", "id"],
                      nameKeys: ["branch_name", "name"],
                      master: "/masters/branches",
                    },
                    {
                      label: "Shift",
                      field: "shift_id",
                      alt: "shiftId",
                      rows: shifts,
                      idKeys: ["shift_id", "id"],
                      nameKeys: ["shift_name", "name"],
                      master: "/masters/shifts",
                    },
                    {
                      label: "Work Location",
                      field: "work_location_id",
                      alt: "work_location_id",
                      rows: workLocations as unknown as Record<
                        string,
                        unknown
                      >[],
                      idKeys: ["location_id", "work_location_id", "id"],
                      nameKeys: ["location_name", "name"],
                      master: "/hrms/work-locations",
                    },
                  ] as const
                ).map((ref) => {
                  const form = empForm as Record<string, unknown>;
                  const current = form[ref.field] ?? form[ref.alt];
                  return (
                    <label key={ref.field} className="altrex-field">
                      <span>{ref.label}</span>
                      <Select
                        className="altrex-input"
                        value={current == null ? "" : String(current)}
                        onChange={(e) =>
                          setEmpForm({
                            ...empForm,
                            [ref.field]: e.target.value
                              ? Number(e.target.value)
                              : null,
                          })
                        }
                      >
                        <option value="">
                          {ref.rows.length === 0
                            ? `No ${ref.label.toLowerCase()}s yet — add in ${ref.master}`
                            : `Select ${ref.label.toLowerCase()}…`}
                        </option>
                        {sortByName(ref.rows, (row) =>
                          ref.nameKeys
                            .map((k) => row[k])
                            .find((v) => v != null),
                        ).map((row) => {
                          const id = ref.idKeys
                            .map((k) => row[k])
                            .find((v) => v != null);
                          const name = ref.nameKeys
                            .map((k) => row[k])
                            .find((v) => v != null);
                          if (id == null) return null;
                          return (
                            <option key={String(id)} value={String(id)}>
                              {String(name ?? `#${id}`)}
                            </option>
                          );
                        })}
                      </Select>
                    </label>
                  );
                })}
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "0.5rem",
                  marginTop: "1.25rem",
                }}
              >
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEmployeeDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  {selectedEmployee ? "Update" : "Save Employee"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIALOG: MARK ATTENDANCE */}
      {isAttendanceDialogOpen && (
        <div
          className="altrex-dialog-overlay"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
          }}
        >
          <div
            className="altrex-dialog"
            style={{
              background: "var(--background)",
              borderRadius: "0.5rem",
              padding: "1.5rem",
              width: "100%",
              maxWidth: "30rem",
            }}
          >
            <h3
              style={{
                fontSize: "1.125rem",
                fontWeight: "bold",
                marginBottom: "1rem",
              }}
            >
              Mark Employee Attendance
            </h3>
            <form onSubmit={handleSaveAttendance}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                <label className="altrex-field">
                  <span>Employee</span>
                  <Select
                    className="altrex-input"
                    required
                    value={attForm.employee_id}
                    onChange={(e) =>
                      setAttForm({ ...attForm, employee_id: e.target.value })
                    }
                  >
                    <option value="">
                      {employees.length === 0
                        ? "No employees yet — add one first"
                        : "Select employee…"}
                    </option>
                    {sortByName(employees).map((e) => (
                      <option
                        key={e.employee_id ?? e.id}
                        value={e.employee_id ?? e.id}
                      >
                        {e.first_name ?? e.firstName}{" "}
                        {e.last_name ?? e.lastName}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="altrex-field">
                  <span>Date</span>
                  <input
                    className="altrex-input"
                    type="date"
                    value={attForm.date}
                    onChange={(e) =>
                      setAttForm({ ...attForm, date: e.target.value })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Status</span>
                  <Select
                    className="altrex-input"
                    value={attForm.status}
                    onChange={(e) =>
                      setAttForm({ ...attForm, status: e.target.value })
                    }
                  >
                    <option value="present">Present</option>
                    <option value="absent">Absent</option>
                    <option value="half_day">Half Day</option>
                    <option value="leave">On Leave</option>
                  </Select>
                </label>
                <label className="altrex-field">
                  <span>Worked Hours</span>
                  <input
                    className="altrex-input"
                    type="number"
                    min={0}
                    step="0.25"
                    placeholder={
                      serverSettings.standard_daily_hours != null
                        ? `Standard: ${serverSettings.standard_daily_hours}`
                        : "Leave blank to calculate from punches"
                    }
                    value={attForm.worked_hours}
                    onChange={(e) =>
                      setAttForm({
                        ...attForm,
                        worked_hours:
                          e.target.value === "" ? "" : Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Remarks</span>
                  <input
                    className="altrex-input"
                    value={attForm.remarks}
                    onChange={(e) =>
                      setAttForm({ ...attForm, remarks: e.target.value })
                    }
                  />
                </label>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "0.5rem",
                  marginTop: "1.25rem",
                }}
              >
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsAttendanceDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Submit Attendance</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIALOG: APPLY LEAVE */}
      {isLeaveDialogOpen && (
        <div
          className="altrex-dialog-overlay"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
          }}
        >
          <div
            className="altrex-dialog"
            style={{
              background: "var(--background)",
              borderRadius: "0.5rem",
              padding: "1.5rem",
              width: "100%",
              maxWidth: "30rem",
            }}
          >
            <h3
              style={{
                fontSize: "1.125rem",
                fontWeight: "bold",
                marginBottom: "1rem",
              }}
            >
              Apply for Leave
            </h3>
            <form onSubmit={handleSaveLeave}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                <label className="altrex-field">
                  <span>Leave Type</span>
                  <Select
                    className="altrex-input"
                    required
                    value={leaveForm.leave_type_id}
                    onChange={(e) =>
                      setLeaveForm({
                        ...leaveForm,
                        leave_type_id: e.target.value,
                      })
                    }
                  >
                    <option value="">
                      {leaveTypesQuery.isLoading
                        ? "Loading leave types…"
                        : leaveTypes.length === 0
                          ? "No leave types configured"
                          : "Select leave type…"}
                    </option>
                    {sortByName(leaveTypes).map((t) => {
                      const id = t.leave_type_id ?? t.id;
                      return (
                        <option key={id} value={id}>
                          {t.name}
                          {t.code ? ` (${t.code})` : ""}
                        </option>
                      );
                    })}
                  </Select>
                </label>
                <label className="altrex-field">
                  <span>Start Date</span>
                  <input
                    className="altrex-input"
                    type="date"
                    required
                    value={leaveForm.start_date}
                    onChange={(e) =>
                      setLeaveForm({ ...leaveForm, start_date: e.target.value })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>End Date</span>
                  <input
                    className="altrex-input"
                    type="date"
                    required
                    value={leaveForm.end_date}
                    onChange={(e) =>
                      setLeaveForm({ ...leaveForm, end_date: e.target.value })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Reason</span>
                  <textarea
                    className="altrex-input"
                    rows={3}
                    required
                    value={leaveForm.reason}
                    onChange={(e) =>
                      setLeaveForm({ ...leaveForm, reason: e.target.value })
                    }
                  />
                </label>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "0.5rem",
                  marginTop: "1.25rem",
                }}
              >
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsLeaveDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Submit Request</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIALOG: GENERATE PAYROLL */}
      {isPayrollDialogOpen && (
        <div
          className="altrex-dialog-overlay"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
          }}
        >
          <div
            className="altrex-dialog"
            style={{
              background: "var(--background)",
              borderRadius: "0.5rem",
              padding: "1.5rem",
              width: "100%",
              maxWidth: "25rem",
            }}
          >
            <h3
              style={{
                fontSize: "1.125rem",
                fontWeight: "bold",
                marginBottom: "1rem",
              }}
            >
              Generate Monthly Payroll
            </h3>
            <form onSubmit={handleSavePayroll}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                <label className="altrex-field">
                  <span>Year</span>
                  <input
                    className="altrex-input"
                    type="number"
                    value={payrollForm.year}
                    onChange={(e) =>
                      setPayrollForm({
                        ...payrollForm,
                        year: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Month</span>
                  <Select
                    className="altrex-input"
                    value={payrollForm.month}
                    onChange={(e) =>
                      setPayrollForm({
                        ...payrollForm,
                        month: Number(e.target.value),
                      })
                    }
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                      <option key={m} value={m}>
                        {monthName(m)}
                      </option>
                    ))}
                  </Select>
                </label>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "0.5rem",
                  marginTop: "1.25rem",
                }}
              >
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsPayrollDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Run Payroll</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIALOG: ADD WORK LOCATION */}
      {isLocationDialogOpen && (
        <div
          className="altrex-dialog-overlay"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 100,
          }}
        >
          <div
            className="altrex-dialog"
            style={{
              background: "var(--background)",
              borderRadius: "0.5rem",
              padding: "1.5rem",
              width: "100%",
              maxWidth: "30rem",
            }}
          >
            <h3
              style={{
                fontSize: "1.125rem",
                fontWeight: "bold",
                marginBottom: "1rem",
              }}
            >
              Add Work Location
            </h3>
            <form onSubmit={handleSaveLocation}>
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                }}
              >
                <label className="altrex-field">
                  <span>Location Name *</span>
                  <input
                    className="altrex-input"
                    required
                    value={locForm.location_name ?? ""}
                    onChange={(e) =>
                      setLocForm({ ...locForm, location_name: e.target.value })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Location Type</span>
                  <Select
                    className="altrex-input"
                    value={locForm.location_type ?? "office"}
                    onChange={(e) =>
                      setLocForm({ ...locForm, location_type: e.target.value })
                    }
                  >
                    <option value="office">Office</option>
                    <option value="site">Project Site</option>
                    <option value="warehouse">Warehouse</option>
                    <option value="other">Other</option>
                  </Select>
                </label>
                <label className="altrex-field">
                  <span>Address</span>
                  <input
                    className="altrex-input"
                    value={locForm.address ?? ""}
                    onChange={(e) =>
                      setLocForm({ ...locForm, address: e.target.value })
                    }
                  />
                </label>
                <label className="altrex-field">
                  <span>Geo-fence Radius (Meters)</span>
                  <input
                    className="altrex-input"
                    type="number"
                    value={locForm.radius_meters ?? 200}
                    onChange={(e) =>
                      setLocForm({
                        ...locForm,
                        radius_meters: Number(e.target.value),
                      })
                    }
                  />
                </label>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "0.5rem",
                  marginTop: "1.25rem",
                }}
              >
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsLocationDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Save Location</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
