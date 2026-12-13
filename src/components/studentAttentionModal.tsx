import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, LoaderCircle, Search, UserSearch, X } from "lucide-react";
import {
  type StudentAttentionKey,
  useGetAttentionStudentsQuery,
} from "../redux/api";
import { EmptyState, ErrorState, LoadingState } from "./feedback/DataStates";
import { getErrorMessage } from "./feedback/errorMessage";
import { Pagination } from "./student/shared/Pagination";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 300;

export type AttentionTab = {
  key: StudentAttentionKey;
  title: string;
  description: string;
  count: number;
  /** Tailwind classes for the tab's count badge. */
  badgeClass: string;
};

/**
 * Popup listing the students behind each "Need Attention" item, one tab per item.
 * Follows the same Department and Batch filters as the counts on the card.
 */
export function StudentAttentionModal({
  tabs,
  initialKey,
  departmentId,
  batch,
  onClose,
}: {
  tabs: AttentionTab[];
  initialKey: StudentAttentionKey;
  departmentId?: string;
  batch?: number;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [activeKey, setActiveKey] = useState(initialKey);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  // Wait until the user stops typing, then start again from page 1.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const { data, isLoading, isFetching, error, refetch } = useGetAttentionStudentsQuery({
    key: activeKey,
    ...(departmentId ? { departmentId } : {}),
    ...(batch ? { batch } : {}),
    ...(search ? { search } : {}),
    page,
    pageSize: PAGE_SIZE,
  });

  const activeTab = tabs.find((tab) => tab.key === activeKey) ?? tabs[0];
  const students = data?.students ?? [];
  const pagination = data?.pagination;

  const selectTab = (key: StudentAttentionKey) => {
    setActiveKey(key);
    setPage(1);
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-3 sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="attention-modal-title"
        className="flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-4 py-3 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <h2 id="attention-modal-title" className="text-sm font-semibold text-slate-900 sm:text-base">
              Students Needing Attention
            </h2>
            <p className="mt-0.5 truncate text-[11px] text-slate-500 sm:text-xs">
              {activeTab?.description}
              {(departmentId || batch) && " · Filtered by the Department and Batch selected on the page"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tabs */}
        <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-gray-200 px-3 sm:px-4">
          {tabs.map((tab) => {
            const selected = tab.key === activeKey;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectTab(tab.key)}
                className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2.5 text-[11px] font-medium transition sm:text-xs ${
                  selected
                    ? "border-cyan-500 text-cyan-600"
                    : "border-transparent text-slate-500 hover:text-slate-700"
                }`}
              >
                {tab.title}
                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${tab.badgeClass}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 px-4 py-3 sm:px-5">
          <div className="relative w-full max-w-xs">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search name, email or register no."
              className="h-8 w-full rounded-md border border-gray-200 pl-8 pr-2 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </div>
          {isFetching && !isLoading && <LoaderCircle size={14} className="animate-spin text-slate-400" />}
        </div>

        {/* Table */}
        <div className="min-h-0 flex-1 overflow-auto px-4 sm:px-5">
          <table className="w-full min-w-[720px] text-left text-[11px] sm:text-xs">
            <thead className="sticky top-0 bg-gray-50 text-slate-500">
              <tr>
                <th className="px-3 py-2 font-semibold">Student</th>
                <th className="px-3 py-2 font-semibold">Register No.</th>
                <th className="px-3 py-2 font-semibold">Department</th>
                <th className="px-3 py-2 font-semibold">Batch</th>
                <th className="px-3 py-2 font-semibold">Reason</th>
                <th className="px-3 py-2 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6}>
                    <LoadingState size="sm" label="Loading students..." />
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6}>
                    <ErrorState
                      size="sm"
                      title="Couldn't load students"
                      message={getErrorMessage(error, "Something went wrong while fetching students. Try again.")}
                      onRetry={() => void refetch()}
                      retrying={isFetching}
                    />
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      size="sm"
                      icon={UserSearch}
                      title={search ? "No students match your search" : "No students in this list"}
                      description={search ? "Try a different name, email or register number." : "Nobody needs attention here right now."}
                    />
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr key={student.id ?? student.userUuid ?? student.email} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                    <td className="max-w-[220px] px-3 py-2.5">
                      <p className="truncate font-semibold text-slate-800">{student.name || "Name not added"}</p>
                      <p className="truncate text-[10px] text-slate-500 sm:text-[11px]">{student.email}</p>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{student.registrationNumber ?? "—"}</td>
                    <td className="max-w-[180px] truncate px-3 py-2.5 text-slate-600" title={student.department?.name}>
                      {student.department?.name ?? "—"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                      {student.batch ?? "—"}
                      {student.semester ? ` · Sem ${student.semester}` : ""}
                    </td>
                    <td className="max-w-[260px] px-3 py-2.5">
                      <span className="line-clamp-2 text-slate-700" title={student.detail}>{student.detail}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {student.id ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/students/${student.id}`)}
                          className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1 text-[11px] font-medium text-cyan-600 transition hover:bg-cyan-50"
                        >
                          <Eye size={13} />
                          View
                        </button>
                      ) : (
                        // No student profile yet, so there is nothing to open.
                        <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700" title="This student has not created their profile yet">
                          No profile yet
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pagination && pagination.total > 0 && (
          <div className="border-t border-gray-200 px-4 py-3 sm:px-5">
            <Pagination
              centered
              page={pagination.page}
              pageSize={pagination.pageSize}
              total={pagination.total}
              totalPages={pagination.totalPages}
              noun="student"
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}
