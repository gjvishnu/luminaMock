import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { CompanyPicker, type PickedCompany } from "./addCompanyModal";
import { downloadExcel, type ExcelRow } from "./exportExcel";
import { SelectPageCheckbox, SelectRowCheckbox, SelectionSummary } from "./selection/SelectionControls";
import { useRowSelection, type RowSelection } from "./selection/useRowSelection";
import { toast } from "material-react-toastify";
import {
  Building2,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  LoaderCircle,
  Lock,
  Mail,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserRound,
  Users,
  X,
  UserX,
} from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "./feedback/DataStates";
import {
  type CreateUserRequest,
  type ManagedUser,
  type UserListParams,
  useCreateUserMutation,
  useDeactivateUserMutation,
  useGetUsersQuery,
  useUpdateUserMutation,
} from "../redux/api";
import { useUserRole } from "../context/useUserRole";

// Search, filters, counts and paging all come from GET /api/users.

type FormRole = CreateUserRequest["role"];
type UserRoleTab = NonNullable<UserListParams["role"]>;

const roleTabs: { key: UserRoleTab; label: string; summaryKey: "students" | "placementOfficers" | "admins" | "recruiters" }[] = [
  { key: "STUDENT", label: "Students", summaryKey: "students" },
  { key: "PLACEMENT_OFFICER", label: "Placement Officers", summaryKey: "placementOfficers" },
  { key: "ADMIN", label: "Admins", summaryKey: "admins" },
  { key: "RECRUITER", label: "Recruiters", summaryKey: "recruiters" },
];

const PAGE_SIZE = 10;
const SEARCH_DELAY_MS = 300;

function getApiErrorMessage(error: unknown) {
  if (typeof error === "object" && error !== null && "data" in error) {
    const data = (error as { data?: { message?: string } | string }).data;
    if (typeof data === "string") return data;
    if (data?.message) return data.message;
  }

  return "Something went wrong. Please try again.";
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDate(rawDate?: string) {
  if (!rawDate) return "—";
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return rawDate;
  return `${String(date.getDate()).padStart(2, "0")} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function getInitials(user: ManagedUser) {
  const source = user.name?.trim() || user.email.split("@")[0].replace(/[._-]/g, " ");
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length > 1) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return source.slice(0, 2).toUpperCase() || "US";
}

function getBatchLabel(user: ManagedUser) {
  const student = user.student;
  if (!student || (student.batch === null && student.semester === null)) return "—";
  if (student.semester === null) return String(student.batch);
  if (student.batch === null) return `Sem ${student.semester}`;
  return `${student.batch} · Sem ${student.semester}`;
}

function statusLabel(status?: string) {
  return status?.toUpperCase() === "INACTIVE" ? "Inactive" : "Active";
}

function statusClass(status?: string) {
  return status?.toUpperCase() === "INACTIVE"
    ? "bg-rose-50 text-rose-600"
    : "bg-emerald-50 text-emerald-600";
}

function ModalShell({ title, description, icon: Icon, onClose, children }: {
  title: string;
  description: string;
  icon: typeof UserPlus;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    // The overlay scrolls, so a tall form (a recruiter's company list) stays reachable.
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/40 backdrop-blur-xs">
      <div className="flex min-h-full items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
              <Icon size={22} />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">{title}</h2>
              <p className="text-xs text-gray-500">{description}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-700">{label} <span className="text-red-500">*</span></span>
      {children}
    </label>
  );
}

function TextInput({ icon: Icon, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { icon: typeof Mail }) {
  return (
    <span className="relative block">
      <Icon size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input {...props} className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" />
    </span>
  );
}

function StatusBadge({ status }: { status?: string }) {
  const inactive = status?.toUpperCase() === "INACTIVE";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusClass(status)}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${inactive ? "bg-rose-500" : "bg-emerald-500"}`} />
      {statusLabel(status)}
    </span>
  );
}

function ActionButtons({ onDelete, disabled }: { onDelete: () => void; disabled: boolean }) {
  return (
    <div className="flex items-center justify-center gap-1">
      <button type="button" title="View (coming soon)" aria-label="View user (coming soon)" disabled className="rounded p-1 text-slate-300"><Eye size={15} /></button>
      <button type="button" title="Delete user" aria-label="Delete user" disabled={disabled} onClick={onDelete} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"><Trash2 size={15} /></button>
    </div>
  );
}

function ModalActions({ isLoading, onCancel, submitLabel = "Create User" }: { isLoading: boolean; onCancel: () => void; submitLabel?: string }) {
  return (
    <div className="mt-6 flex items-center justify-end gap-3 pt-2">
      <button type="button" onClick={onCancel} className="rounded-xl border border-gray-200 bg-slate-100 px-5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200">Cancel</button>
      <button type="submit" disabled={isLoading} className="flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-cyan-600 disabled:opacity-50">
        {isLoading && <LoaderCircle size={15} className="animate-spin" />}
        {isLoading ? "Saving..." : submitLabel}
      </button>
    </div>
  );
}

function FormError({ message }: { message: string }) {
  return <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-600">{message}</div>;
}

// A recruiter's name and company: checked here so the form can point at the field.
function checkRecruiterFields(name: string, company: PickedCompany | null) {
  if (!name.trim()) return "Enter the recruiter's name.";
  if (!/\p{L}/u.test(name)) return "Recruiter name must contain letters.";
  if (!company) return "Choose the recruiter's company, or add a new one.";
  return null;
}

function RecruiterFields({ name, onNameChange, company, onCompanyChange }: {
  name: string;
  onNameChange: (name: string) => void;
  company: PickedCompany | null;
  onCompanyChange: (company: PickedCompany) => void;
}) {
  return (
    <>
      <Field label="Name"><TextInput icon={UserRound} value={name} onChange={(event) => onNameChange(event.target.value)} placeholder="Enter recruiter's full name" maxLength={150} autoComplete="off" required /></Field>
      <div>
        <CompanyPicker value={company} onChange={onCompanyChange} />
        <p className="mt-1 text-[10px] text-slate-400">The recruiter only sees this company's job drives and applicants.</p>
      </div>
    </>
  );
}

// Links a recruiter account that has no company yet (or changes its name and company).
function LinkRecruiterModal({ user, onClose }: { user: ManagedUser; onClose: () => void }) {
  const [updateUser, { isLoading }] = useUpdateUserMutation();
  const [name, setName] = useState(user.recruiter?.name ?? user.name ?? "");
  const [company, setCompany] = useState<PickedCompany | null>(user.recruiter?.company ?? null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const problem = checkRecruiterFields(name, company);
    if (problem || !company) return setError(problem);
    setError(null);
    try {
      await updateUser({ userUuid: user.userUuid, body: { name: name.trim(), companyId: company.id } }).unwrap();
      toast.success(`${name.trim()} is now linked to ${company.name}.`);
      onClose();
    } catch (updateError) {
      setError(getApiErrorMessage(updateError));
    }
  };

  return (
    <ModalShell title="Link Recruiter to Company" description={user.email} icon={Building2} onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {error && <FormError message={error} />}
        <RecruiterFields
          name={name}
          onNameChange={setName}
          company={company}
          onCompanyChange={(picked) => {
            setCompany(picked);
            setError(null);
          }}
        />
        <ModalActions isLoading={isLoading} onCancel={onClose} submitLabel="Save" />
      </form>
    </ModalShell>
  );
}

export function UserManagement() {
  const { role } = useUserRole();
  const [activeTab, setActiveTab] = useState<UserRoleTab>("STUDENT");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Search waits until typing stops.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setCurrentPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const isStudentTab = activeTab === "STUDENT";
  const params: UserListParams = {
    role: activeTab,
    ...(search ? { search } : {}),
    ...(statusFilter ? { status: statusFilter as NonNullable<UserListParams["status"]> } : {}),
    ...(isStudentTab && departmentFilter ? { departmentId: departmentFilter } : {}),
    ...(isStudentTab && batchFilter ? { batch: Number(batchFilter) } : {}),
  };
  const usersQuery = useGetUsersQuery({ ...params, page: currentPage, pageSize: PAGE_SIZE }, { skip: role !== "admin" });
  const [createUser, { isLoading: isCreatingUser }] = useCreateUserMutation();
  const [deactivateUser, { isLoading: isDeletingUser }] = useDeactivateUserMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState("");
  const [userPassword, setUserPassword] = useState("");
  const [userRole, setUserRole] = useState<FormRole>("STUDENT");
  const [recruiterName, setRecruiterName] = useState("");
  const [recruiterCompany, setRecruiterCompany] = useState<PickedCompany | null>(null);
  const [userToLink, setUserToLink] = useState<ManagedUser | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [userToDelete, setUserToDelete] = useState<ManagedUser | null>(null);
  const [exporting, setExporting] = useState(false);

  const data = usersQuery.data;
  // Each role tab exports its own file, so each starts with nothing ticked.
  const selection = useRowSelection(data?.data ?? [], (user) => user.userUuid, activeTab);
  const summary = data?.summary;
  const pagination = data?.pagination;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const hasFilters = Boolean(search || statusFilter || departmentFilter || batchFilter);

  const resetFilters = () => {
    setSearchInput("");
    setSearch("");
    setDepartmentFilter("");
    setBatchFilter("");
    setStatusFilter("");
    setCurrentPage(1);
  };

  const closeModal = () => {
    setModalOpen(false);
    setModalError(null);
    setShowPassword(false);
  };

  const handleCreateUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setModalError(null);

    const isRecruiter = userRole === "RECRUITER";
    if (isRecruiter) {
      const problem = checkRecruiterFields(recruiterName, recruiterCompany);
      if (problem) return setModalError(problem);
    }

    try {
      const user = await createUser({
        email: userEmail.trim(),
        password: userPassword,
        role: userRole,
        ...(isRecruiter && recruiterCompany ? { name: recruiterName.trim(), companyId: recruiterCompany.id } : {}),
      }).unwrap();
      if (isRecruiter && !user.recruiter) {
        toast.warn("The recruiter account was created, but the server did not link it to a company. Use \"Link company\" on the Recruiters tab.");
      } else toast.success(
        user.restored
          ? `${user.email} was deleted before, so that account was restored with the new password and role.`
          : "User created successfully.",
      );
      setUserEmail("");
      setUserPassword("");
      setUserRole("STUDENT");
      setRecruiterName("");
      setRecruiterCompany(null);
      closeModal();
    } catch (error) {
      setModalError(getApiErrorMessage(error));
    }
  };

  const handleDeleteUser = async () => {
    const user = userToDelete;
    if (!user?.userUuid) return;

    try {
      await deactivateUser(user.userUuid).unwrap();
      selection.remove((selected) => selected.userUuid === user.userUuid);
      setUserToDelete(null);
      toast.success(`${user.email} deleted successfully.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  // Export: only the ticked users of this tab (from any page).
  const handleExport = async () => {
    setExporting(true);
    try {
      const isRecruiterTab = activeTab === "RECRUITER";
      const header = ["Name", "Email", "Role", ...(isRecruiterTab ? ["Company"] : ["Registration No.", "Department", "Batch / Semester"]), "Status", "Created On"];
      const rows: ExcelRow[] = selection.selectedRows.map((user) => [
        user.name ?? "",
        user.email,
        user.role,
        ...(isRecruiterTab
          ? [user.recruiter?.company.name ?? ""]
          : [user.student?.registrationNumber ?? "", user.student?.department?.name ?? "", getBatchLabel(user) === "—" ? "" : getBatchLabel(user)]),
        statusLabel(user.status),
        formatDate(user.createdAt),
      ]);
      await downloadExcel(`lumina-${activeTab.toLowerCase()}-users`, [header, ...rows], { sheetName: "Users" });
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  const first = pagination && pagination.total > 0 ? (pagination.page - 1) * pagination.pageSize + 1 : 0;
  const last = pagination ? Math.min(pagination.page * pagination.pageSize, pagination.total) : 0;

  return (
    <div className="w-full space-y-4 text-slate-800">
      <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
          <UserCheck size={22} strokeWidth={2} />
        </div>
        <div>
          <h1 className="text-base font-bold text-gray-900 sm:text-lg">Actions</h1>
          <p className="text-xs text-gray-500">Manage users, placements, drives and the entire platform.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Students" value={summary?.students} icon={Users} tone="cyan" />
        <StatCard label="Placement Officers" value={summary?.placementOfficers} icon={BriefcaseBusiness} tone="violet" />
        <StatCard label="Admins" value={summary?.admins} icon={ShieldCheck} tone="blue" />
        <StatCard label="Total Users" value={summary?.total} icon={UserCheck} tone="emerald" />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 pb-3 pt-4">
          <div className="flex items-center gap-6 overflow-x-auto">
            {roleTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setCurrentPage(1);
                  if (tab.key !== "STUDENT") {
                    setDepartmentFilter("");
                    setBatchFilter("");
                  }
                }}
                className={`whitespace-nowrap border-b-2 pb-2 text-xs font-bold transition ${activeTab === tab.key ? "border-cyan-500 text-cyan-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}
              >
                {tab.label} ({summary ? summary[tab.summaryKey] : "—"})
              </button>
            ))}
          </div>

          <button type="button" onClick={() => setModalOpen(true)} className="flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600">
            <Plus size={16} /> Create New User
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 bg-slate-50/50 p-4">
          <div className="relative min-w-[260px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={isStudentTab ? "Search by name, email, or registration number..." : "Search by email..."}
              className="h-9 w-full rounded-lg border border-gray-200 bg-white pl-9 pr-3 text-xs text-gray-700 outline-none placeholder:text-gray-400 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-100"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isStudentTab && (
              <>
                <FilterSelect
                  label="Department"
                  allLabel="All Departments"
                  value={departmentFilter}
                  options={data?.filters.departments ?? []}
                  onChange={(value) => { setDepartmentFilter(value); setCurrentPage(1); }}
                />
                <FilterSelect
                  label="Batch"
                  allLabel="All Batches"
                  value={batchFilter}
                  options={(data?.filters.batches ?? []).map((option) => ({ value: String(option.value), label: option.label }))}
                  onChange={(value) => { setBatchFilter(value); setCurrentPage(1); }}
                />
              </>
            )}
            <FilterSelect
              label="Status"
              allLabel="All Status"
              value={statusFilter}
              options={data?.filters.statuses ?? []}
              onChange={(value) => { setStatusFilter(value); setCurrentPage(1); }}
            />
            <button type="button" onClick={resetFilters} disabled={!hasFilters} className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">
              <RotateCcw size={14} /> Reset
            </button>
            <SelectionSummary selection={selection} />
            <button type="button" onClick={() => void handleExport()} disabled={exporting || selection.count === 0} className="flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50">
              {exporting ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />} Export
            </button>
          </div>
        </div>

        {usersQuery.error ? (
          <ErrorState
            title="Couldn't load users"
            message={getApiErrorMessage(usersQuery.error)}
            onRetry={() => void usersQuery.refetch()}
            retrying={usersQuery.isFetching}
          />
        ) : (
          <div className={`transition-opacity ${usersQuery.isFetching && !usersQuery.isLoading ? "opacity-60" : ""}`}>
            <UserTable
              users={data?.data ?? []}
              rowOffset={first > 0 ? first - 1 : 0}
              isLoading={usersQuery.isLoading}
              isStudentTab={isStudentTab}
              isRecruiterTab={activeTab === "RECRUITER"}
              hasFilters={hasFilters}
              selection={selection}
              onDelete={setUserToDelete}
              onLinkCompany={setUserToLink}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 p-4 text-xs text-gray-500">
          <span>
            Showing {first} to {last} of {pagination?.total ?? 0} user{pagination?.total === 1 ? "" : "s"}
          </span>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={15} /></button>
            {Array.from({ length: totalPages }, (_, index) => index + 1)
              .filter((page) => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1)
              .map((page) => (
                <button key={page} type="button" onClick={() => setCurrentPage(page)} className={`flex h-8 min-w-8 items-center justify-center rounded-lg border px-1.5 text-xs font-semibold ${currentPage === page ? "border-cyan-400 bg-cyan-50 text-cyan-600" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}>{page}</button>
              ))}
            <button type="button" aria-label="Next page" disabled={currentPage >= totalPages} onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight size={15} /></button>
          </div>
          <span className="text-[11px] text-slate-400">Live data from Lumina API</span>
        </div>
      </div>

      {modalOpen && (
        <ModalShell title="Create New User" description="Add a user to the platform." icon={UserPlus} onClose={closeModal}>
          <form onSubmit={handleCreateUser} className="mt-6 space-y-4">
            {modalError && <FormError message={modalError} />}
            <Field label="Email Address"><TextInput icon={Mail} type="email" value={userEmail} onChange={(event) => setUserEmail(event.target.value)} placeholder="Enter email address" autoComplete="off" required /></Field>
            <Field label="Password">
              <span className="relative block">
                <Lock size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type={showPassword ? "text" : "password"} value={userPassword} onChange={(event) => setUserPassword(event.target.value)} placeholder="Enter password" autoComplete="new-password" required className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-10 text-xs text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" />
                <button type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
            </Field>
            <Field label="Role">
              <select value={userRole} onChange={(event) => setUserRole(event.target.value as FormRole)} className="h-10 w-full rounded-xl border border-gray-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100">
                <option value="STUDENT">Student</option>
                <option value="PLACEMENT_OFFICER">Placement Officer</option>
                <option value="ADMIN">Admin</option>
                <option value="RECRUITER">Recruiter</option>
              </select>
            </Field>
            {userRole === "RECRUITER" && (
              <RecruiterFields
                name={recruiterName}
                onNameChange={setRecruiterName}
                company={recruiterCompany}
                onCompanyChange={(company) => {
                  setRecruiterCompany(company);
                  setModalError(null);
                }}
              />
            )}
            <ModalActions isLoading={isCreatingUser} onCancel={closeModal} />
          </form>
        </ModalShell>
      )}

      {userToLink && <LinkRecruiterModal user={userToLink} onClose={() => setUserToLink(null)} />}

      {userToDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4" role="presentation">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="delete-user-title">
            <h2 id="delete-user-title" className="text-base font-bold text-slate-900">Delete user?</h2>
            <p className="mt-2 text-sm text-slate-500">Are you sure you want to delete {userToDelete.email}? This user will be marked inactive.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setUserToDelete(null)} disabled={isDeletingUser} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
              <button type="button" onClick={handleDeleteUser} disabled={isDeletingUser} className="inline-flex items-center gap-2 rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-60">
                {isDeletingUser ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, icon: Icon, tone }: { label: string; value: number | undefined; icon: typeof Users; tone: "cyan" | "violet" | "blue" | "emerald" }) {
  const tones = {
    cyan: "bg-cyan-50 text-cyan-600",
    violet: "bg-violet-50 text-violet-600",
    blue: "bg-blue-50 text-blue-600",
    emerald: "bg-emerald-50 text-emerald-600",
  };

  return (
    <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div>
        <p className="text-xs font-medium text-gray-500">{label}</p>
        <p className="mt-1 text-xl font-bold text-gray-900">{value === undefined ? "—" : value.toLocaleString("en-IN")}</p>
      </div>
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tones[tone]}`}><Icon size={20} /></div>
    </div>
  );
}

function FilterSelect({ label, allLabel, value, options, onChange }: {
  label: string;
  allLabel: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="h-9 min-w-[132px] appearance-none rounded-lg border border-gray-200 bg-white px-3 pr-8 text-xs font-medium text-gray-600 outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-100">
        <option value="">{allLabel}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400">⌄</span>
    </label>
  );
}

function UserTable({ users, rowOffset, isLoading, isStudentTab, isRecruiterTab, hasFilters, selection, onDelete, onLinkCompany }: {
  users: ManagedUser[];
  rowOffset: number;
  isLoading: boolean;
  isStudentTab: boolean;
  isRecruiterTab: boolean;
  hasFilters: boolean;
  selection: RowSelection<ManagedUser>;
  onDelete: (user: ManagedUser) => void;
  onLinkCompany: (user: ManagedUser) => void;
}) {
  const columnCount = isStudentTab ? 10 : isRecruiterTab ? 8 : 7;

  return (
    <div className="w-full overflow-x-auto">
      <table className={`w-full ${isStudentTab ? "min-w-[980px]" : "min-w-[680px]"} text-left text-xs text-gray-600`}>
        <thead className="border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="w-10 p-3 pl-5"><SelectPageCheckbox selection={selection} noun="users" /></th>
            <th className="p-3">#</th>
            <th className="p-3">Name</th>
            <th className="p-3">Email</th>
            {isStudentTab && <th className="p-3">Registration No.</th>}
            {isStudentTab && <th className="p-3">Department</th>}
            {isStudentTab && <th className="p-3">Batch / Semester</th>}
            {isRecruiterTab && <th className="p-3">Company</th>}
            <th className="p-3">Status</th>
            <th className="p-3">Created On</th>
            <th className="p-3 text-center">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {isLoading ? (
            <tr><td colSpan={columnCount}><LoadingState label="Loading users..." /></td></tr>
          ) : users.length === 0 ? (
            <tr>
              <td colSpan={columnCount}>
                <EmptyState
                  icon={UserX}
                  title="No users found"
                  description={hasFilters ? "Try a different search or filter." : "Create a new user to get started."}
                />
              </td>
            </tr>
          ) : users.map((user, index) => (
            <tr key={user.userUuid} className="hover:bg-gray-50/70">
              <td className="p-3 pl-5"><SelectRowCheckbox selection={selection} row={user} label={user.name ?? user.email} /></td>
              <td className="p-3 font-medium text-gray-400">{rowOffset + index + 1}</td>
              <td className="p-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-[10px] font-bold text-cyan-700">{getInitials(user)}</span>
                  {user.name ? (
                    <span className="font-semibold text-gray-900">{user.name}</span>
                  ) : (
                    <span className="italic text-gray-400">Name not set</span>
                  )}
                </div>
              </td>
              <td className="p-3 text-gray-500">{user.email}</td>
              {isStudentTab && <td className="p-3">{user.student?.registrationNumber ?? "—"}</td>}
              {isStudentTab && <td className="p-3">{user.student?.department?.name ?? "—"}</td>}
              {isStudentTab && <td className="p-3">{getBatchLabel(user)}</td>}
              {isRecruiterTab && (
                <td className="p-3">
                  {user.recruiter ? (
                    <button type="button" onClick={() => onLinkCompany(user)} title="Change name or company" className="inline-flex items-center gap-1.5 font-medium text-gray-700 hover:text-cyan-700">
                      <Building2 size={13} className="text-cyan-600" />{user.recruiter.company.name}
                    </button>
                  ) : (
                    <button type="button" onClick={() => onLinkCompany(user)} className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700 hover:bg-amber-100">
                      <Building2 size={12} />Link company
                    </button>
                  )}
                </td>
              )}
              <td className="p-3"><StatusBadge status={user.status} /></td>
              <td className="p-3 text-gray-500">{formatDate(user.createdAt)}</td>
              <td className="p-3 text-center"><ActionButtons onDelete={() => onDelete(user)} disabled={user.status.toUpperCase() === "INACTIVE"} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
