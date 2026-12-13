import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  Info,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  Smartphone,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useState, type DragEvent, type ReactNode } from "react";
import { toast } from "material-react-toastify";
import {
  API_BASE_URL,
  useCreateAnnouncementMutation,
  useDeleteAnnouncementMutation,
  useGetAnnouncementOptionsQuery,
  useGetAnnouncementRecipientsQuery,
  useGetAnnouncementsQuery,
  useUpdateAnnouncementMutation,
  type Announcement,
  type AnnouncementAttachment,
  type AnnouncementAudience,
  type AnnouncementChannel,
  type AnnouncementInput,
  type AnnouncementOptions,
  type AnnouncementStatus,
} from "../redux/api";
import { store } from "../redux/store";
import { getApiErrorMessage } from "./formHelpers";

/** A file picked on this screen, read into base64 so it can travel in the JSON body. */
type NewFile = { key: string; fileName: string; fileSize: number; content: string };

const TITLE_MAX = 150;
const MESSAGE_MAX = 2000;
const ALLOWED_TEXT = "PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, JPG, PNG";

const CHANNEL_INFO: Record<AnnouncementChannel, { description: string; tone: string; Icon: typeof Mail }> = {
  EMAIL: { description: "Send via email to students", tone: "text-cyan-600", Icon: Mail },
  SMS: { description: "Send via SMS to students' mobile numbers", tone: "text-blue-600", Icon: Smartphone },
  WHATSAPP: { description: "Send via WhatsApp to students (if number available)", tone: "text-emerald-500", Icon: MessageCircle },
  IN_APP: { description: "Send in-app notification", tone: "text-slate-400", Icon: Bell },
};

const STATUS_STYLES: Record<AnnouncementStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-slate-100 text-slate-600 ring-slate-200" },
  SENT: { label: "Sent", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  PARTIAL: { label: "Partly sent", className: "bg-amber-50 text-amber-700 ring-amber-200" },
  FAILED: { label: "Failed", className: "bg-rose-50 text-rose-700 ring-rose-200" },
};

const EDITABLE: AnnouncementStatus[] = ["DRAFT", "FAILED"];

const formatSize = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${Number((bytes / (1024 * 1024)).toFixed(1))} MB` : `${Math.max(Math.round(bytes / 1024), 1)} KB`;

const formatDate = (value: string) =>
  new Date(value).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const extensionOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

const readAsBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });

/** A saved attachment needs the login token, so it is fetched and saved from memory. */
async function downloadAttachment(announcementId: string, file: AnnouncementAttachment) {
  const accessToken = store.getState().auth.accessToken;
  const response = await fetch(`${API_BASE_URL}/api/announcements/${announcementId}/attachments/${file.id}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });
  if (!response.ok) throw new Error("Could not download the file. Please try again.");
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = file.fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The announcement saved with a 502 (sent, but every email failed), so the form can retry it. */
const failedAnnouncement = (error: unknown) => {
  const data = (error as { data?: { announcement?: Announcement } } | null)?.data;
  return data?.announcement ?? null;
};

export const Announcements = () => {
  const { data: options, isLoading: optionsLoading, isError: optionsFailed, isFetching: optionsFetching, refetch: refetchOptions } = useGetAnnouncementOptionsQuery();
  const [createAnnouncement] = useCreateAnnouncementMutation();
  const [updateAnnouncement] = useUpdateAnnouncementMutation();
  const [deleteAnnouncement] = useDeleteAnnouncementMutation();

  const [draftId, setDraftId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [audience, setAudience] = useState<AnnouncementAudience | "">("");
  const [departmentId, setDepartmentId] = useState("");
  const [batch, setBatch] = useState("");
  const [semester, setSemester] = useState("");
  const [channels, setChannels] = useState<AnnouncementChannel[]>(["EMAIL"]);
  const [savedFiles, setSavedFiles] = useState<AnnouncementAttachment[]>([]);
  const [newFiles, setNewFiles] = useState<NewFile[]>([]);
  const [fileError, setFileError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);

  const filters = {
    departmentIds: departmentId ? [departmentId] : [],
    batches: batch ? [Number(batch)] : [],
    semesters: semester ? [Number(semester)] : [],
  };
  const recipients = useGetAnnouncementRecipientsQuery(
    { audience: audience || "ALL_STUDENTS", ...filters },
    { skip: !audience },
  );
  const recipientCount = audience ? recipients.data?.count : undefined;

  const limits = options?.limits;
  const emailReady = Boolean(options?.email.configured);
  const allFiles = [...savedFiles.map((file) => ({ key: file.id, fileName: file.fileName, fileSize: file.fileSize, saved: file })), ...newFiles.map((file) => ({ ...file, saved: null }))];

  const resetForm = () => {
    setDraftId(null);
    setTitle("");
    setMessage("");
    setAudience("");
    setDepartmentId("");
    setBatch("");
    setSemester("");
    setChannels(["EMAIL"]);
    setSavedFiles([]);
    setNewFiles([]);
    setFileError("");
  };

  const loadAnnouncement = (announcement: Announcement) => {
    setDraftId(announcement.id);
    setTitle(announcement.title);
    setMessage(announcement.message);
    setAudience(announcement.audience ?? "");
    setDepartmentId(announcement.departmentIds[0] ?? "");
    setBatch(announcement.batches[0] ? String(announcement.batches[0]) : "");
    setSemester(announcement.semesters[0] ? String(announcement.semesters[0]) : "");
    setChannels(announcement.channels.length ? announcement.channels : ["EMAIL"]);
    setSavedFiles(announcement.attachments);
    setNewFiles([]);
    setFileError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const addFiles = async (picked: File[]) => {
    if (!limits || picked.length === 0) return;
    const problems: string[] = [];
    const accepted: NewFile[] = [];
    let count = allFiles.length;
    let total = allFiles.reduce((sum, file) => sum + file.fileSize, 0);

    for (const file of picked) {
      if (!limits.extensions.includes(extensionOf(file.name))) problems.push(`${file.name}: only ${ALLOWED_TEXT} files can be attached.`);
      else if (file.size === 0) problems.push(`${file.name} is empty.`);
      else if (file.size > limits.maxFileBytes) problems.push(`${file.name} is larger than ${formatSize(limits.maxFileBytes)}.`);
      else if (count + 1 > limits.maxAttachments) problems.push(`At most ${limits.maxAttachments} files can be attached.`);
      else if (total + file.size > limits.maxTotalBytes) problems.push(`Attachments must be ${formatSize(limits.maxTotalBytes)} or smaller in total.`);
      else {
        try {
          accepted.push({ key: `${file.name}-${file.size}-${Date.now()}-${accepted.length}`, fileName: file.name, fileSize: file.size, content: await readAsBase64(file) });
          count += 1;
          total += file.size;
        } catch (error) {
          problems.push(error instanceof Error ? error.message : `Could not read ${file.name}.`);
        }
      }
    }

    setNewFiles((current) => [...current, ...accepted]);
    setFileError([...new Set(problems)].join(" "));
  };

  const removeFile = (key: string) => {
    setSavedFiles((current) => current.filter((file) => file.id !== key));
    setNewFiles((current) => current.filter((file) => file.key !== key));
    setFileError("");
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    void addFiles(Array.from(event.dataTransfer.files));
  };

  const toggleChannel = (channel: AnnouncementChannel) => {
    setChannels((selected) => (selected.includes(channel) ? selected.filter((item) => item !== channel) : [...selected, channel]));
  };

  const body = (send: boolean): AnnouncementInput => ({
    title: title.trim(),
    message: message.trim(),
    audience: audience || null,
    ...filters,
    channels,
    attachments: newFiles.map(({ fileName, content }) => ({ fileName, content })),
    ...(draftId ? { keepAttachmentIds: savedFiles.map((file) => file.id) } : {}),
    send,
  });

  /** Why the announcement cannot be sent yet, or "" when it can. */
  const sendProblem = () => {
    if (!options) return "The announcement settings haven't loaded. Click Retry at the top of the page.";
    if (!title.trim()) return "Enter a title.";
    if (!message.trim()) return "Write a message.";
    if (!audience) return "Choose who to send the announcement to.";
    if (!channels.includes("EMAIL")) return "Choose Email: it is the only channel available for now.";
    if (!emailReady) return "Email is not set up on the server yet.";
    if (recipientCount === 0) return "No students match this audience. Change the audience or the filters.";
    return "";
  };

  const save = async (send: boolean) => {
    setBusy(send ? "send" : "draft");
    try {
      const request = draftId ? updateAnnouncement({ id: draftId, body: body(send) }) : createAnnouncement(body(send));
      const { announcement } = await request.unwrap();

      if (!send) {
        setDraftId(announcement.id);
        setSavedFiles(announcement.attachments);
        setNewFiles([]);
        toast.success("Announcement saved as draft.");
        return;
      }

      const { emailsSent, emailsFailed, recipientCount: total } = announcement;
      if (emailsFailed > 0) toast.warning(`Emailed ${emailsSent} of ${total} students. ${emailsFailed} could not be sent.`);
      else toast.success(`Announcement emailed to ${emailsSent} student${emailsSent === 1 ? "" : "s"}.`);
      resetForm();
    } catch (error) {
      // Every email failed: the announcement is saved as Failed, so keep it in the form to retry.
      const saved = failedAnnouncement(error);
      if (saved) {
        setDraftId(saved.id);
        setSavedFiles(saved.attachments);
        setNewFiles([]);
      }
      toast.error(getApiErrorMessage(error, send ? "Couldn't send the announcement. Please try again." : "Couldn't save the draft. Please try again."));
    } finally {
      setBusy(null);
      setConfirming(false);
    }
  };

  const onSaveDraft = () => {
    if (!title.trim()) {
      toast.error("Enter a title before saving the draft.");
      return;
    }
    void save(false);
  };

  const onSend = () => {
    const problem = sendProblem();
    if (problem) {
      toast.error(problem);
      return;
    }
    setConfirming(true);
  };

  const onDelete = async (announcement: Announcement) => {
    if (!window.confirm(`Delete "${announcement.title}"?`)) return;
    try {
      await deleteAnnouncement(announcement.id).unwrap();
      if (announcement.id === draftId) resetForm();
      toast.success("Announcement deleted.");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't delete the announcement."));
    }
  };

  const audienceLabel = options?.audiences.find((item) => item.value === audience)?.label;
  const departmentName = options?.departments.find((item) => item.id === departmentId)?.name;
  const disabled = busy !== null;

  return (
    <div className="min-h-full space-y-3 pb-5 text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{draftId ? "Edit Announcement" : "Create Announcement"}</h1>
          <p className="mt-1 text-xs text-slate-500">Share important updates with students and keep everyone informed.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {draftId && (
            <button type="button" onClick={resetForm} disabled={busy !== null} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60">
              <Plus size={14} /> New
            </button>
          )}
          <button type="button" onClick={onSaveDraft} disabled={disabled} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60">
            {busy === "draft" && <Loader2 size={14} className="animate-spin" />} Save as Draft
          </button>
          <button type="button" onClick={onSend} disabled={disabled} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-cyan-500 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600 disabled:opacity-60">
            {busy === "send" ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Send Announcement
          </button>
        </div>
      </div>

      {optionsFailed && !options && (
        <Banner tone="error">
          Couldn't load the announcement settings, so the audience and email options are missing.
          <button type="button" onClick={() => void refetchOptions()} disabled={optionsFetching} className="ml-auto shrink-0 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60">
            {optionsFetching ? "Retrying…" : "Retry"}
          </button>
        </Banner>
      )}
      {optionsLoading && <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin" /> Loading announcement settings…</p>}
      {options && !emailReady && <Banner tone="warning">Email is not set up on the server yet, so announcements can be saved as drafts but not sent.</Banner>}

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_390px]">
        <main className="min-w-0 space-y-3">
          <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionTitle number="1" title="Announcement Details" />
            <div className="mt-3">
              <FieldLabel label="Announcement Title" required />
              <input value={title} onChange={(event) => setTitle(event.target.value.slice(0, TITLE_MAX))} placeholder="Enter announcement title" className="h-9 w-full rounded-md border border-slate-200 px-2.5 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100" />
              <p className="mt-1 text-right text-[10px] text-slate-500">{title.length}/{TITLE_MAX}</p>
            </div>
            <div className="mt-1">
              <FieldLabel label="Message" required />
              <textarea value={message} maxLength={MESSAGE_MAX} onChange={(event) => setMessage(event.target.value)} placeholder="Type your message here. Leave a blank line between paragraphs." className="h-[160px] w-full resize-y rounded-md border border-slate-200 p-3 text-xs leading-relaxed text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100" />
              <p className="mt-1 flex justify-between gap-2 text-[10px] text-slate-500"><span>Each student is greeted by name at the top of the email.</span><span>{message.length}/{MESSAGE_MAX}</span></p>
            </div>
            <div className="mt-3">
              <FieldLabel label="Attach Files (Optional)" />
              <label
                onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={onDrop}
                className={`flex min-h-[68px] cursor-pointer flex-wrap items-center justify-center gap-3 rounded-md border border-dashed px-3 py-2 text-center transition ${dragging ? "border-cyan-400 bg-cyan-50" : "border-cyan-200 bg-cyan-50/10 hover:bg-cyan-50/40"}`}
              >
                <Upload size={18} className="text-cyan-500" />
                <span className="text-xs text-slate-600">Drag &amp; drop files here or</span>
                <span className="rounded-md border border-cyan-300 bg-white px-4 py-1.5 text-xs font-semibold text-cyan-600">Browse Files</span>
                <input type="file" multiple disabled={!limits} accept={limits?.extensions.map((ext) => `.${ext}`).join(",")} className="sr-only" onChange={(event) => {
                  void addFiles(Array.from(event.target.files ?? []));
                  event.currentTarget.value = "";
                }} />
              </label>
              <p className="mt-1.5 text-[10px] text-slate-500">Allowed files: {ALLOWED_TEXT} (Max {limits ? formatSize(limits.maxFileBytes) : "10 MB"} each, {limits ? formatSize(limits.maxTotalBytes) : "20 MB"} in total). Files are attached to the email.</p>
              {fileError && <p role="alert" className="mt-1.5 text-[10px] font-medium text-rose-600 sm:text-xs">{fileError}</p>}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionTitle number="2" title="Select Audience" />
            <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <SelectField label="Send To" required value={audience} onChange={(value) => setAudience(value as AnnouncementAudience | "")} placeholder="Select audience" options={(options?.audiences ?? []).map((item) => ({ value: item.value, label: item.label }))} />
              <SelectField label="Department (Optional)" value={departmentId} onChange={setDepartmentId} placeholder="All departments" options={(options?.departments ?? []).map((item) => ({ value: item.id, label: item.name }))} />
              <SelectField label="Batch (Optional)" value={batch} onChange={setBatch} placeholder="All batches" options={(options?.batches ?? []).map((item) => ({ value: String(item), label: String(item) }))} />
              <SelectField label="Semester (Optional)" value={semester} onChange={setSemester} placeholder="All semesters" options={(options?.semesters ?? []).map((item) => ({ value: String(item), label: `Semester ${item}` }))} />
            </div>
            <RecipientNote audience={audience} description={options?.audiences.find((item) => item.value === audience)?.description} count={recipientCount} loading={recipients.isFetching} failed={recipients.isError} />
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionTitle number="3" title="Mode of communication" />
            <p className="mt-1 text-[10px] text-slate-500 sm:text-xs">Select the channels to send this announcement. Email is available now; the others are coming soon.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {(options?.channels ?? []).map((channel) => (
                <ChannelCard key={channel.value} channel={channel} selected={channels.includes(channel.value)} onToggle={() => toggleChannel(channel.value)} />
              ))}
            </div>
            {options?.email.fromEmail && (
              <div className="mt-3 flex items-center gap-2 rounded-md border border-cyan-100 bg-cyan-50/50 px-3 py-2 text-[10px] text-cyan-700 sm:text-xs">
                <Mail size={14} className="shrink-0 text-cyan-500" />
                <span className="min-w-0 break-words">Emails are sent from <span className="font-semibold">{options.email.fromName}</span> &lt;{options.email.fromEmail}&gt;.</span>
              </div>
            )}
          </section>
        </main>

        <aside className="min-w-0 space-y-3">
          <AnnouncementPreview title={title} message={message} files={allFiles} draftId={draftId} onRemove={removeFile} />
          <AnnouncementSummary
            rows={[
              ["Audience", audienceLabel ?? "Not selected"],
              ["Department", departmentName ?? "All departments"],
              ["Batch", batch || "All batches"],
              ["Semester", semester ? `Semester ${semester}` : "All semesters"],
              ["Recipients", recipientCount === undefined ? "—" : `${recipientCount} student${recipientCount === 1 ? "" : "s"}`],
            ]}
            channels={channels}
            options={options}
          />
          <RecentAnnouncements activeId={draftId} onEdit={loadAnnouncement} onDelete={onDelete} />
        </aside>
      </div>

      {confirming && (
        <ConfirmSend
          title={title.trim()}
          count={recipientCount ?? 0}
          attachments={allFiles.length}
          sending={busy === "send"}
          onCancel={() => setConfirming(false)}
          onConfirm={() => void save(true)}
        />
      )}
    </div>
  );
};

function Banner({ tone, children }: { tone: "error" | "warning"; children: ReactNode }) {
  const style = tone === "error" ? "border-rose-100 bg-rose-50 text-rose-700" : "border-amber-100 bg-amber-50 text-amber-800";
  return <div role="status" className={`flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${style}`}><AlertTriangle size={15} className="shrink-0" />{children}</div>;
}

function SectionTitle({ number, title }: { number: string; title: string }) {
  return <h2 className="text-sm font-bold text-cyan-500 sm:text-base"><span className="mr-1">{number}.</span>{title}</h2>;
}

function FieldLabel({ label, required = false }: { label: string; required?: boolean }) {
  return <span className="mb-1.5 block text-[10px] font-semibold text-slate-700 sm:text-xs">{label}{required && <span className="ml-0.5 text-rose-500">*</span>}</span>;
}

function SelectField({ label, value, options, placeholder, onChange, required = false }: { label: string; value: string; options: { value: string; label: string }[]; placeholder: string; onChange: (value: string) => void; required?: boolean }) {
  return (
    <label className="block">
      <FieldLabel label={label} required={required} />
      <span className="relative block">
        <select value={value} onChange={(event) => onChange(event.target.value)} className="h-9 w-full appearance-none rounded-md border border-slate-200 bg-white px-2.5 pr-8 text-[11px] font-medium text-slate-700 outline-none transition focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100 sm:text-xs">
          <option value="">{placeholder}</option>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
      </span>
    </label>
  );
}

function RecipientNote({ audience, description, count, loading, failed }: { audience: string; description?: string; count?: number; loading: boolean; failed: boolean }) {
  if (!audience) {
    return <div className="mt-3 flex items-center gap-2 rounded-md border border-cyan-100 bg-cyan-50/70 px-3 py-2 text-[10px] text-cyan-700 sm:text-xs"><Info size={15} className="shrink-0 text-cyan-500" />Choose who receives this announcement. It is sent to the selected audience only.</div>;
  }
  const empty = !loading && count === 0;
  return (
    <div className={`mt-3 flex items-center gap-2 rounded-md border px-3 py-2 text-[10px] sm:text-xs ${empty ? "border-amber-100 bg-amber-50 text-amber-800" : "border-cyan-100 bg-cyan-50/70 text-cyan-700"}`}>
      {loading ? <Loader2 size={15} className="shrink-0 animate-spin text-cyan-500" /> : <Info size={15} className={`shrink-0 ${empty ? "text-amber-500" : "text-cyan-500"}`} />}
      <span>
        {failed ? "Couldn't count the recipients." : loading || count === undefined ? "Counting recipients…" : empty ? "No students match this audience. Change the audience or the filters." : <><span className="font-semibold">{count} student{count === 1 ? "" : "s"}</span> will receive this announcement.</>}
        {description && !empty && <span className="text-cyan-600/80"> · {description}</span>}
      </span>
    </div>
  );
}

function ChannelCard({ channel, selected, onToggle }: { channel: AnnouncementOptions["channels"][number]; selected: boolean; onToggle: () => void }) {
  const { Icon, tone, description } = CHANNEL_INFO[channel.value];
  const on = selected && channel.available;
  return (
    <button type="button" onClick={onToggle} disabled={!channel.available} aria-pressed={on} className={`relative flex min-h-[116px] flex-col items-start rounded-md border p-3 text-left transition ${on ? "border-cyan-400 bg-cyan-50/30 shadow-sm" : "border-slate-200 bg-white"} ${channel.available ? "hover:border-cyan-200" : "cursor-not-allowed opacity-60"}`}>
      <span className={`mb-3 ${tone}`}><Icon size={18} /></span>
      <span className="text-xs font-bold text-slate-800">{channel.label}</span>
      <span className="mt-1 text-[10px] leading-relaxed text-slate-600">{description}</span>
      {!channel.available && <span className="mt-2 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-500">Coming soon</span>}
      {on && <span className="absolute right-2 top-2 flex h-4 w-4 items-center justify-center rounded bg-cyan-500 text-[10px] font-bold text-white">✓</span>}
    </button>
  );
}

type PreviewFile = { key: string; fileName: string; fileSize: number; saved: AnnouncementAttachment | null };

function AnnouncementPreview({ title, message, files, draftId, onRemove }: { title: string; message: string; files: PreviewFile[]; draftId: string | null; onRemove: (key: string) => void }) {
  const paragraphs = message.trim().split(/\n\s*\n/).filter(Boolean);
  const download = (file: AnnouncementAttachment) => {
    if (!draftId) return;
    downloadAttachment(draftId, file).catch((error: Error) => toast.error(error.message));
  };

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="text-sm font-bold text-slate-800 sm:text-base">Announcement Preview</h2>
      <div className="mt-4 space-y-3 text-xs text-slate-700">
        <div>
          <p className="font-bold text-slate-800">Title</p>
          <p className={`mt-2 break-words font-medium ${title.trim() ? "" : "text-slate-400"}`}>{title.trim() || "Your title appears here"}</p>
        </div>
        <div>
          <p className="font-bold text-slate-800">Message</p>
          {paragraphs.length ? (
            <div className="mt-2 space-y-3 break-words leading-relaxed">
              <p className="text-slate-500">Hi &lt;student name&gt;,</p>
              {paragraphs.map((paragraph, index) => <p key={index} className="whitespace-pre-line">{paragraph}</p>)}
            </div>
          ) : (
            <p className="mt-2 text-slate-400">Your message appears here.</p>
          )}
        </div>
      </div>
      <div className="mt-4 border-t border-slate-100 pt-4">
        <p className="text-xs font-semibold text-slate-700">Attachments ({files.length})</p>
        {files.length === 0 ? (
          <p className="mt-2 text-[10px] text-slate-400">No files attached.</p>
        ) : (
          <div className="mt-2 divide-y divide-slate-100 rounded-md border border-slate-200">
            {files.map((file) => {
              const ext = extensionOf(file.fileName);
              const tone = ext === "pdf" ? "bg-rose-50 text-rose-500" : ["jpg", "jpeg", "png"].includes(ext) ? "bg-violet-50 text-violet-500" : ["xls", "xlsx"].includes(ext) ? "bg-emerald-50 text-emerald-600" : "bg-blue-50 text-blue-500";
              return (
                <div key={file.key} className="flex items-center gap-2 px-2.5 py-2">
                  <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${tone}`}><FileText size={15} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[10px] font-semibold text-slate-700">{file.fileName}</span>
                    <span className="block text-[9px] text-slate-500">{formatSize(file.fileSize)}{file.saved ? " · saved" : ""}</span>
                  </span>
                  {file.saved && <button type="button" onClick={() => download(file.saved!)} aria-label={`Download ${file.fileName}`} className="text-slate-400 hover:text-cyan-600"><Download size={15} /></button>}
                  <button type="button" onClick={() => onRemove(file.key)} aria-label={`Remove ${file.fileName}`} className="text-slate-400 hover:text-rose-600"><X size={15} /></button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function AnnouncementSummary({ rows, channels, options }: { rows: [string, string][]; channels: AnnouncementChannel[]; options?: AnnouncementOptions }) {
  const available = (options?.channels ?? []).filter((channel) => channel.available && channels.includes(channel.value));
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="text-sm font-bold text-slate-800 sm:text-base">Announcement Summary</h2>
      <div className="mt-4 space-y-3 text-xs">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-3">
            <span className="font-medium text-slate-500">{label}</span>
            <span className="max-w-[210px] text-right font-semibold text-slate-700">{value}</span>
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600">Delivery Medium</span>
        <div className="flex items-center gap-2">
          {(options?.channels ?? []).map((channel) => {
            const { Icon } = CHANNEL_INFO[channel.value];
            const on = channel.available && channels.includes(channel.value);
            return <span key={channel.value} title={channel.label} className={`flex h-8 w-8 items-center justify-center rounded-full ${on ? "bg-cyan-50 text-cyan-600" : "bg-slate-100 text-slate-300"}`}><Icon size={15} /></span>;
          })}
          <span className="ml-1 text-[10px] font-semibold text-slate-500">{available.length ? available.map((channel) => channel.label).join(", ") : "None"}</span>
        </div>
      </div>
      <div className="mt-5 flex gap-2 rounded-md border border-amber-100 bg-amber-50 p-3 text-[10px] leading-relaxed text-amber-800 sm:text-xs">
        <Info size={16} className="mt-0.5 shrink-0 text-amber-500" />
        <span>Please review the announcement before sending. Once sent, it is emailed to every student in the audience and can no longer be changed.</span>
      </div>
    </section>
  );
}

function RecentAnnouncements({ activeId, onEdit, onDelete }: { activeId: string | null; onEdit: (announcement: Announcement) => void; onDelete: (announcement: Announcement) => void }) {
  const { data, isLoading, isError } = useGetAnnouncementsQuery({ pageSize: 5 });
  const items = data?.data ?? [];

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="text-sm font-bold text-slate-800 sm:text-base">Recent Announcements</h2>
      {isLoading ? (
        <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin" /> Loading…</p>
      ) : isError ? (
        <p className="mt-3 text-xs text-rose-600">Couldn't load recent announcements.</p>
      ) : items.length === 0 ? (
        <p className="mt-3 text-xs text-slate-400">No announcements yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {items.map((item) => {
            const status = STATUS_STYLES[item.status];
            const editable = EDITABLE.includes(item.status);
            return (
              <li key={item.id} className={`flex items-start gap-2 py-2.5 ${item.id === activeId ? "-mx-2 rounded-md bg-cyan-50/60 px-2" : ""}`}>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-xs font-semibold text-slate-800">{item.title}</span>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold ring-1 ${status.className}`}>{status.label}</span>
                  </span>
                  <span className="mt-0.5 block text-[10px] text-slate-500">
                    {item.status === "DRAFT" ? `Saved ${formatDate(item.updatedAt)}` : (
                      <>
                        {item.status === "SENT" && <CheckCircle2 size={11} className="-mt-0.5 mr-1 inline text-emerald-500" />}
                        {item.emailsSent} of {item.recipientCount} emailed · {formatDate(item.sentAt ?? item.updatedAt)}
                      </>
                    )}
                  </span>
                  {item.status === "FAILED" && item.lastError && <span className="mt-0.5 block truncate text-[10px] text-rose-600" title={item.lastError}>{item.lastError}</span>}
                </span>
                {editable && (
                  <span className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => onEdit(item)} aria-label={`Edit ${item.title}`} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-cyan-600"><Pencil size={14} /></button>
                    <button type="button" onClick={() => onDelete(item)} aria-label={`Delete ${item.title}`} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"><Trash2 size={14} /></button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ConfirmSend({ title, count, attachments, sending, onCancel, onConfirm }: { title: string; count: number; attachments: number; sending: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-send-title">
      <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-50 text-cyan-600"><Send size={18} /></span>
        <h2 id="confirm-send-title" className="mt-3 text-base font-bold text-slate-900">Send this announcement?</h2>
        <p className="mt-2 break-words text-xs leading-relaxed text-slate-600">
          <span className="font-semibold text-slate-800">"{title}"</span> will be emailed to <span className="font-semibold text-slate-800">{count} student{count === 1 ? "" : "s"}</span>
          {attachments > 0 ? ` with ${attachments} attachment${attachments === 1 ? "" : "s"}` : ""}. This can't be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={sending} className="h-9 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
          <button type="button" onClick={onConfirm} disabled={sending} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-cyan-500 px-3 text-xs font-semibold text-white hover:bg-cyan-600 disabled:opacity-60">
            {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} {sending ? "Sending…" : "Send now"}
          </button>
        </div>
      </div>
    </div>
  );
}
