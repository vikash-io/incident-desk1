
import { useState, useEffect, useCallback } from "react";
import "./App.css";

const API_URL = "http://localhost:5001/api/incidents";

function App() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "Infrastructure",
    severity: "Medium",
  });

  const parseApiResponse = async (response) => {
    const contentType = response.headers.get("content-type") || "";
    const rawText = await response.text();

    if (!contentType.includes("application/json")) {
      throw new Error(
        `Expected JSON response from server (status ${response.status}), received ${contentType || "unknown content type"}`
      );
    }

    let data;
    try {
      data = rawText ? JSON.parse(rawText) : {};
    } catch {
      throw new Error(`Invalid JSON response from server (status ${response.status})`);
    }

    if (!response.ok || !data.success) {
      throw new Error(data.message || `Request failed with status ${response.status}`);
    }

    return data;
  };

  const fetchIncidents = useCallback(async () => {
    try {
      const response = await fetch(API_URL);
      const result = await parseApiResponse(response);
      setIncidents(result.data || []);
    } catch (error) {
      console.error("Failed to fetch incidents:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch(API_URL);
        const result = await parseApiResponse(response);
        if (active) {
          setIncidents(result.data || []);
        }
      } catch (error) {
        console.error("Failed to fetch incidents:", error);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const createIncident = async (e) => {
    e.preventDefault();

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      await parseApiResponse(response);

      setShowForm(false);
      setForm({
        title: "",
        description: "",
        category: "Infrastructure",
        severity: "Medium",
      });

      await fetchIncidents();
    } catch (error) {
      alert(error.message);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });

      await parseApiResponse(response);
      await fetchIncidents();
    } catch (error) {
      alert(error.message);
    }
  };

  const filteredIncidents = incidents.filter((incident) => {
    const matchesSearch =
      incident.title?.toLowerCase().includes(search.toLowerCase()) ||
      incident.category?.toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" || incident.status === filter;

    return matchesSearch && matchesFilter;
  });

  const openCount = incidents.filter(
    (i) => i.status === "Open"
  ).length;

  const progressCount = incidents.filter(
    (i) =>
      i.status === "Acknowledged" ||
      i.status === "Investigating" ||
      i.status === "In Progress"
  ).length;

  const resolvedCount = incidents.filter(
    (i) => i.status === "Resolved"
  ).length;

  const criticalCount = incidents.filter(
    (i) => i.severity === "Critical"
  ).length;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">I</div>
          <div>
            <h2>IncidentDesk</h2>
            <span>MANAGEMENT SYSTEM</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <div className="nav-item active">
          <span>▦</span> Dashboard
        </div>

        <div className="nav-item" onClick={() => setFilter("All")}>
          <span>▤</span> All Incidents
        </div>

        <div className="nav-label">MANAGE</div>

        <div className="nav-item" onClick={() => setFilter("Open")}>
          <span>◷</span> Open Incidents
        </div>

        <div className="nav-item" onClick={() => setFilter("Resolved")}>
          <span>✓</span> Resolved
        </div>

        <div className="sidebar-bottom">
          <div className="user-avatar">V</div>
          <div>
            <strong>Administrator</strong>
            <span>Incident Manager</span>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace /</span>
            <strong> Dashboard</strong>
          </div>

          <div className="topbar-right">
            <span className="system-status">
              <span className="status-dot"></span>
              System Operational
            </span>
            <div className="top-avatar">V</div>
          </div>
        </header>

        <section className="content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">OVERVIEW</span>
              <h1>Incident Dashboard</h1>
              <p>Monitor, manage and resolve your incidents.</p>
            </div>

            <button
              className="primary-btn"
              onClick={() => setShowForm(true)}
            >
              + Create Incident
            </button>
          </div>

          <div className="stats-grid">
            <StatCard title="Total Incidents" value={incidents.length} icon="▤" />
            <StatCard title="Open Incidents" value={openCount} icon="◷" />
            <StatCard title="In Progress" value={progressCount} icon="↻" />
            <StatCard title="Resolved" value={resolvedCount} icon="✓" />
          </div>

          <div className="alert-banner">
            <div className="alert-icon">!</div>
            <div>
              <strong>{criticalCount} Critical Incidents</strong>
              <p>Keep an eye on high-priority issues that need attention.</p>
            </div>
          </div>

          <section className="incident-section">
            <div className="section-heading">
              <div>
                <h2>Recent Incidents</h2>
                <p>Manage and track all reported incidents.</p>
              </div>

              <button className="secondary-btn" onClick={fetchIncidents}>
                ↻ Refresh
              </button>
            </div>

            <div className="table-toolbar">
              <input
                type="text"
                placeholder="Search incidents..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="All">All Status</option>
                <option value="Open">Open</option>
                <option value="Acknowledged">Acknowledged</option>
                <option value="Investigating">Investigating</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>

            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>INCIDENT</th>
                    <th>CATEGORY</th>
                    <th>SEVERITY</th>
                    <th>STATUS</th>
                    <th>REPORTED</th>
                    <th>ACTION</th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="6" className="empty">
                        Loading incidents...
                      </td>
                    </tr>
                  ) : filteredIncidents.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="empty">
                        No incidents found.
                      </td>
                    </tr>
                  ) : (
                    filteredIncidents.map((incident) => (
                      <tr key={incident._id}>
                        <td>
                          <strong>{incident.title}</strong>
                          <span className="description">
                            {incident.description}
                          </span>
                        </td>

                        <td>{incident.category}</td>

                        <td>
                          <span className={`badge ${incident.severity?.toLowerCase()}`}>
                            {incident.severity}
                          </span>
                        </td>

                        <td>
                          <span className={`badge ${incident.status?.toLowerCase().replace(" ", "-")}`}>
                            {incident.status}
                          </span>
                        </td>

                        <td>
                          {incident.createdAt
                            ? new Date(incident.createdAt).toLocaleDateString()
                            : "—"}
                        </td>

                        <td>
                          {incident.status !== "Resolved" && (
                            <button
                              className="resolve-btn"
                              onClick={() => updateStatus(incident._id, "Resolved")}
                            >
                              Resolve
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <footer>
            IncidentDesk © 2026 · Incident Management Platform
          </footer>
        </section>
      </main>

      {showForm && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-heading">
              <div>
                <h2>Create Incident</h2>
                <p>Report a new incident to your workspace.</p>
              </div>
              <button onClick={() => setShowForm(false)}>✕</button>
            </div>

            <form onSubmit={createIncident}>
              <label>Incident Title</label>
              <input
                required
                placeholder="Enter incident title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />

              <label>Description</label>
              <textarea
                required
                placeholder="Describe the incident..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />

              <label>Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                <option>Infrastructure</option>
                <option>Security</option>
                <option>Software</option>
                <option>Network</option>
                <option>Hardware</option>
              </select>

              <label>Severity</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value })}
              >
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
                <option>Critical</option>
              </select>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn">
                  Create Incident
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ title, value, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{title}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <h2>{value}</h2>
      <span className="stat-caption">Live database data</span>
    </div>
  );
}

export default App;
