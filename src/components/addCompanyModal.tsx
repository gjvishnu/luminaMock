import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle, X } from "lucide-react";
import { toast } from "material-react-toastify";
import { type CompanyRecord, useCreateCompanyMutation, useGetCompaniesQuery } from "../redux/api";
import { InputField, SearchableDropdown } from "./formFields";

// Add Company: shared by Create Drive and Create User (recruiters).

// Text fields: place names take letters only; names may also hold numbers ("Studio 9").
const lettersOnly = (value: string) => value.replace(/[^\p{L}\s.,'&()/-]/gu, "");
const lettersAndNumbers = (value: string) => value.replace(/[^\p{L}\p{N}\s.,'&()/#+-]/gu, "");
const hasLetter = (value: string) => /\p{L}/u.test(value);

const isWebsite = (value: string) => {
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(value) ? value : `https://${value}`);
    return (url.protocol === "https:" || url.protocol === "http:") && /^[^.]+(\.[^.]+)+$/.test(url.hostname);
  } catch {
    return false;
  }
};

function getCompanyId(company: CompanyRecord) {
  return String(company.companyUuid ?? company.companyId ?? company.id ?? "");
}

function getApiMessage(error: unknown) {
  const data = typeof error === "object" && error !== null && "data" in error
    ? (error as { data?: { message?: string } | string }).data
    : undefined;
  return typeof data === "string" ? data : data?.message ?? "Unable to add company. Please try again.";
}

export function AddCompanyModal({ description, onCreated, onClose }: {
  description: string;
  onCreated: (company: CompanyRecord) => void;
  onClose: () => void;
}) {
  const [createCompany, { isLoading }] = useCreateCompanyMutation();
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [location, setLocation] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // A form inside another form's dialog must not submit the outer form too.
    event.stopPropagation();
    setError(null);
    if (!hasLetter(name)) return setError("Company name must contain letters.");
    if (!hasLetter(location)) return setError("Location must contain letters.");
    if (website.trim() && !isWebsite(website.trim())) {
      return setError("Enter a valid website, e.g. https://example.com.");
    }

    try {
      const company = await createCompany({ name: name.trim(), website: website.trim(), location: location.trim() }).unwrap();
      onCreated(company);
      toast.success("Company added and selected.");
    } catch (createError) {
      setError(getApiMessage(createError));
    }
  };

  // Rendered on <body>: the picker can sit inside another form (Create User), and a form
  // cannot contain a form.
  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="add-company-title">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="add-company-title" className="text-base font-bold text-slate-900">Add Company</h2>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close add company dialog" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {error && <p role="alert" className="rounded-lg border border-rose-100 bg-rose-50 p-3 text-xs font-medium text-rose-600">{error}</p>}
          <InputField label="Company Name" required uppercase maxLength={150} placeholder="Enter company name" value={name} onChange={(value) => setName(lettersAndNumbers(value))} />
          <InputField label="Company Website" placeholder="https://" value={website} onChange={(value) => setWebsite(value.replace(/\s/g, ""))} />
          <InputField label="Location" required uppercase maxLength={150} placeholder="Enter company location" value={location} onChange={(value) => setLocation(lettersOnly(value))} />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
            <button type="submit" disabled={isLoading} className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-60">
              {isLoading && <LoaderCircle size={14} className="animate-spin" />}
              {isLoading ? "Adding..." : "Add Company"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

export type PickedCompany = { id: string; name: string };

// A searchable company list with "Add company", which creates one and selects it.
export function CompanyPicker({ value, onChange, error, label = "Company" }: {
  value: PickedCompany | null;
  onChange: (company: PickedCompany) => void;
  error?: string;
  label?: string;
}) {
  const companiesQuery = useGetCompaniesQuery();
  const [isAdding, setIsAdding] = useState(false);
  const companies = (companiesQuery.data ?? []).filter((company) => company.status !== "INACTIVE");

  return (
    <>
      <SearchableDropdown
        label={label}
        noun="companies"
        placeholder="Select a company"
        addLabel="Add company"
        options={companies.map((company) => ({ value: getCompanyId(company), label: company.name, hint: company.location ?? undefined }))}
        value={value?.id ?? ""}
        selectedLabel={value?.name ?? ""}
        isLoading={companiesQuery.isLoading}
        onSelect={(id) => {
          const company = companies.find((item) => getCompanyId(item) === id);
          if (company) onChange({ id, name: company.name });
        }}
        onAdd={() => setIsAdding(true)}
        error={error}
      />
      {isAdding && (
        <AddCompanyModal
          description="Create a company and link the recruiter to it."
          onClose={() => setIsAdding(false)}
          onCreated={(company) => {
            onChange({ id: getCompanyId(company), name: company.name });
            setIsAdding(false);
          }}
        />
      )}
    </>
  );
}
