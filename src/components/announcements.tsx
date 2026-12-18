import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "material-react-toastify";
import {
  useCreateAnnouncementMutation,
  useDeleteAnnouncementMutation,
  useGetAnnouncementOptionsQuery,
  useGetAnnouncementRecipientsQuery,
  useGetAnnouncementsQuery,
  useUpdateAnnouncementMutation,
  type Announcement,
  type AnnouncementAudience,
  type AnnouncementChannel,
  type AnnouncementInput,
  type AnnouncementOptions,
  type AnnouncementStatus,
} from "../redux/api";
import { ANNOUNCEMENT_STATUS_STYLES } from "./announcementStatus";
import { getApiErrorMessage } from "./formHelpers";

const TITLE_MAX = 150;
const MESSAGE_MAX = 2000;

const CHANNEL_INFO: Record<AnnouncementChannel, { description: string; tone: string; Icon: typeof Mail }> = {
  EMAIL: { description: "Send via email to students", tone: "text-cyan-600", Icon: Mail },
  SMS: { description: "Send via SMS to students' mobile numbers", tone: "text-blue-600", Icon: Smartphone },
  WHATSAPP: { description: "Send via WhatsApp to students (if number available)", tone: "text-emerald-500", Icon: MessageCircle },
  IN_APP: { description: "Pop up live in Lumina and stay in the student's notifications", tone: "text-indigo-500", Icon: Bell },
};

const STATUS_STYLES = ANNOUNCEMENT_STATUS_STYLES;

const EDITABLE: AnnouncementStatus[] = ["DRAFT", "FAILED"];

const formatDate = (value: string) =>
  new Date(value).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** How far a sent announcement got on each channel, e.g. "20 of 20 in-app, 18 of 20 emailed". */
const deliverySummary = ({ channels, recipientCount, emailsSent, inAppSent }: Announcement) =>
  [
    channels.includes("IN_APP") && `${inAppSent} of ${recipientCount} in-app`,
    channels.includes("EMAIL") && `${emailsSent} of ${recipientCount} emailed`,
  ]
    .filter(Boolean)
    .join(", ");

/** The announcement saved with a 502 (every channel failed), so the form can retry it. */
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
  const [channels, setChannels] = useState<AnnouncementChannel[]>(["EMAIL"]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<"draft" | "send" | null>(null);

  const filters = {
    departmentIds: departmentId ? [departmentId] : [],
    batches: batch ? [Number(batch)] : [],
  };
  const recipients = useGetAnnouncementRecipientsQuery(
    { audience: audience || "ALL_STUDENTS", ...filters },
    { skip: !audience },
  );
  const recipientCount = audience ? recipients.data?.count : undefined;

  const byEmail = channels.includes("EMAIL");
  const inApp = channels.includes("IN_APP");
  const emailReady = Boolean(options?.email.configured);

  const resetForm = () => {
    setDraftId(null);
    setTitle("");
    setMessage("");
    setAudience("");
    setDepartmentId("");
    setBatch("");
    setChannels(["EMAIL"]);
  };

  const loadAnnouncement = (announcement: Announcement) => {
    setDraftId(announcement.id);
    setTitle(announcement.title);
    setMessage(announcement.message);
    setAudience(announcement.audience ?? "");
    setDepartmentId(announcement.departmentIds[0] ?? "");
    setBatch(announcement.batches[0] ? String(announcement.batches[0]) : "");
    setChannels(announcement.channels.length ? announcement.channels : ["EMAIL"]);
    window.scrollTo({ top: 0, behavior: "smooth" });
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
    send,
  });

  /** Why the announcement cannot be sent yet, or "" when it can. */
  const sendProblem = () => {
    if (!options) return "The announcement settings haven't loaded. Click Retry at the top of the page.";
    if (!title.trim()) return "Enter a title.";
    if (!message.trim()) return "Write a message.";
    if (!audience) return "Choose who to send the announcement to.";
    if (!byEmail && !inApp) return "Choose Email or In-App Notification.";
    if (byEmail && !emailReady) return "Email is not set up on the server yet. Choose In-App Notification only, or ask for email to be set up.";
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
                toast.success("Announcement saved as draft.");
        return;
      }

      const summary = `${deliverySummary(announcement)}.`;
      if (announcement.status === "SENT") toast.success(`Announcement sent: ${summary}`);
      else toast.warning(`Partly sent: ${summary} ${announcement.lastError ?? ""}`, { autoClose: 12000 });
      resetForm();
    } catch (error) {
      // Nothing was delivered: the announcement is saved as Failed, so keep it in the form to retry.
      const saved = failedAnnouncement(error);
      if (saved) {
        setDraftId(saved.id);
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
          Couldn't load the announcement settings, so the audience and channel options are missing.
          <button type="button" onClick={() => void refetchOptions()} disabled={optionsFetching} className="ml-auto shrink-0 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60">
            {optionsFetching ? "Retrying…" : "Retry"}
          </button>
        </Banner>
      )}
      {optionsLoading && <p className="flex items-center gap-2 text-xs text-slate-500"><Loader2 size={14} className="animate-spin" /> Loading announcement settings…</p>}
      {options && byEmail && !emailReady && <Banner tone="warning">Email is not set up on the server yet. Choose In-App Notification only, or save this as a draft.</Banner>}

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
              <p className="mt-1 flex justify-between gap-2 text-[10px] text-slate-500"><span>{byEmail ? "Each student is greeted by name at the top of the email." : ""}</span><span>{message.length}/{MESSAGE_MAX}</span></p>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionTitle number="2" title="Select Audience" />
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <SelectField label="Send To" required value={audience} onChange={(value) => setAudience(value as AnnouncementAudience | "")} placeholder="Select audience" options={(options?.audiences ?? []).map((item) => ({ value: item.value, label: item.label }))} />
              <SelectField label="Department (Optional)" value={departmentId} onChange={setDepartmentId} placeholder="All departments" options={(options?.departments ?? []).map((item) => ({ value: item.id, label: item.name }))} />
              <SelectField label="Batch (Optional)" value={batch} onChange={setBatch} placeholder="All batches" options={(options?.batches ?? []).map((item) => ({ value: String(item), label: String(item) }))} />
            </div>
            <RecipientNote audience={audience} description={options?.audiences.find((item) => item.value === audience)?.description} count={recipientCount} loading={recipients.isFetching} failed={recipients.isError} />
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <SectionTitle number="3" title="Mode of communication" />
            <p className="mt-1 text-[10px] text-slate-500 sm:text-xs">Select one or more channels to send this announcement.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {(options?.channels ?? []).map((channel) => (
                <ChannelCard key={channel.value} channel={channel} selected={channels.includes(channel.value)} onToggle={() => toggleChannel(channel.value)} />
              ))}
            </div>
            {byEmail && options?.email.fromEmail && (
              <div className="mt-3 flex items-center gap-2 rounded-md border border-cyan-100 bg-cyan-50/50 px-3 py-2 text-[10px] text-cyan-700 sm:text-xs">
                <Mail size={14} className="shrink-0 text-cyan-500" />
                <span className="min-w-0 break-words">Emails are sent from <span className="font-semibold">{options.email.fromName}</span> &lt;{options.email.fromEmail}&gt;.</span>
              </div>
            )}
          </section>
        </main>

        <aside className="min-w-0 space-y-3">
          <AnnouncementPreview title={title} message={message} byEmail={byEmail} />
          <AnnouncementSummary
            rows={[
              ["Audience", audienceLabel ?? "Not selected"],
              ["Department", departmentName ?? "All departments"],
              ["Batch", batch || "All batches"],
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
          byEmail={byEmail}
          inApp={inApp}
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

function AnnouncementPreview({ title, message, byEmail }: { title: string; message: string; byEmail: boolean }) {
  const paragraphs = message.trim().split(/\n\s*\n/).filter(Boolean);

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
              {byEmail && <p className="text-slate-500">Hi &lt;student name&gt;,</p>}
              {paragraphs.map((paragraph, index) => <p key={index} className="whitespace-pre-line">{paragraph}</p>)}
            </div>
          ) : (
            <p className="mt-2 text-slate-400">Your message appears here.</p>
          )}
        </div>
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
        <span>Please review the announcement before sending. Once sent, it goes to every student in the audience and can no longer be changed.</span>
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
                        {deliverySummary(item)} · {formatDate(item.sentAt ?? item.updatedAt)}
                      </>
                    )}
                  </span>
                  {item.lastError && <span className="mt-0.5 block truncate text-[10px] text-rose-600" title={item.lastError}>{item.lastError}</span>}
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

function ConfirmSend({ title, count, byEmail, inApp, sending, onCancel, onConfirm }: { title: string; count: number; byEmail: boolean; inApp: boolean; sending: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-send-title">
      <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-50 text-cyan-600"><Send size={18} /></span>
        <h2 id="confirm-send-title" className="mt-3 text-base font-bold text-slate-900">Send this announcement?</h2>
        <p className="mt-2 break-words text-xs leading-relaxed text-slate-600">
          <span className="font-semibold text-slate-800">"{title}"</span> will be sent {byEmail && inApp ? "by email and as an in-app notification" : byEmail ? "by email" : "as an in-app notification"} to{" "}
          <span className="font-semibold text-slate-800">{count} student{count === 1 ? "" : "s"}</span>. This can't be undone.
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
