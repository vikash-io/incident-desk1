import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Plus, Search, SearchX } from "lucide-react";
import useApi from "../hooks/useApi";
import { incidentsApi } from "../api/endpoints";
import { useAuth, useToast } from "../context/contexts";
import { CATEGORIES, SEVERITIES, STATUSES, canCreateIncidents } from "../utils/constants";
import IncidentTable from "../components/incidents/IncidentTable";
import IncidentForm from "../components/incidents/IncidentForm";
import Pagination from "../components/ui/Pagination";
import { EmptyState, ErrorState } from "../components/ui/States";

const FILTER_KEYS = ["q", "status", "severity", "category", "assignee", "sort", "page"];

export default function IncidentsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [showForm, setShowForm] = useState(false);

  // Filters live in the URL, so they survive refreshes and can be shared
  const query = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || undefined]));
  query.sort = query.sort || "newest";
  query.limit = 10;
  const queryKey = JSON.stringify(query);

  const { data, error, loading, reload } = useApi(
    (signal) => incidentsApi.list(query, { signal }),
    queryKey,
    { keepPreviousData: true }
  );

  const [search, setSearch] = useState(query.q || "");
  useEffect(() => {
    const current = params.get("q") || "";
    if (search.trim() === current) return undefined;
    const timer = setTimeout(() => updateParams({ q: search.trim() }), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only react to typing
  }, [search]);

  function updateParams(changes) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    if (!("page" in changes)) next.delete("page"); // new filters start from page 1
    setParams(next, { replace: true });
  }

  const hasFilters = ["q", "status", "severity", "category", "assignee"].some((k) => params.get(k));

  const createIncident = async (values) => {
    const created = await incidentsApi.create(values);
    setShowForm(false);
    toast.success(`${created.code} reported`);
    navigate(`/incidents/${created._id}`);
  };

  const select = (key, label, options) => (
    <label className="filter">
      <span className="sr-only">{label}</span>
      <select value={params.get(key) || ""} onChange={(e) => updateParams({ [key]: e.target.value })} aria-label={label}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Incidents</h1>
          <p className="muted">{data ? `${data.total} incident${data.total === 1 ? "" : "s"}` : "Loading…"}</p>
        </div>
        {canCreateIncidents(user) && (
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            <Plus size={16} /> Report incident
          </button>
        )}
      </header>

      <section className="card">
        <div className="toolbar">
          <label className="search-input">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search incidents</span>
            <input
              type="search"
              placeholder="Search title, description or INC-0001"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {select("status", "Status", [["", "All statuses"], ...STATUSES.map((s) => [s, s])])}
          {select("severity", "Severity", [["", "All severities"], ...SEVERITIES.map((s) => [s, s])])}
          {select("category", "Category", [["", "All categories"], ...CATEGORIES.map((c) => [c, c])])}
          {select("assignee", "Assignee", [
            ["", "Anyone"],
            ["me", "Assigned to me"],
            ["unassigned", "Unassigned"],
          ])}
          {select("sort", "Sort", [
            ["newest", "Newest first"],
            ["priority", "Highest severity"],
            ["updated", "Recently updated"],
            ["oldest", "Oldest first"],
          ])}
        </div>

        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : data && data.items.length === 0 ? (
          hasFilters ? (
            <EmptyState
              icon={SearchX}
              title="No matching incidents"
              message="Try a different search or clear the filters."
              action={
                <button
                  className="btn btn-ghost"
                  onClick={() => {
                    setSearch("");
                    setParams({}, { replace: true });
                  }}
                >
                  Clear filters
                </button>
              }
            />
          ) : (
            <EmptyState title="No incidents yet" message="When something breaks, report it here so the team can respond." />
          )
        ) : (
          <>
            <IncidentTable items={data?.items || []} loading={loading} />
            {data && (
              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                total={data.total}
                limit={data.limit}
                onPage={(page) => updateParams({ page: String(page) })}
              />
            )}
          </>
        )}
      </section>

      {showForm && <IncidentForm onSubmit={createIncident} onClose={() => setShowForm(false)} />}
    </>
  );
}
