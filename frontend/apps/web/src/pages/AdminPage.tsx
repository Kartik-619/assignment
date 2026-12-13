import { useEffect, useState } from "react";
import { eventsApi, ApiError } from "../api";
import type { Event } from "../types";

const CATEGORIES = ["CONCERT", "CONFERENCE", "SPORTS", "THEATRE", "OTHER"] as const;
type Category = (typeof CATEGORIES)[number];

const emptyForm = {
  eventCode: "",
  name: "",
  description: "",
  venue: "",
  category: "CONCERT" as Category,
  dateTime: "",
  ticketPrice: "",
  totalSeats: "",
};

export function AdminPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await eventsApi.list({ page: 1, limit: 100 });
      setEvents(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load events");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function onChange<K extends keyof typeof emptyForm>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function startEdit(ev: Event) {
    setEditingId(ev.id);
    setForm({
      eventCode: ev.eventCode,
      name: ev.name,
      description: ev.description,
      venue: ev.venue,
      category: ev.category,
      dateTime: new Date(ev.dateTime).toISOString().slice(0, 16),
      ticketPrice: String(ev.ticketPrice),
      totalSeats: String(ev.totalSeats),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetForm() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const payload = {
        eventCode: form.eventCode.trim(),
        name: form.name.trim(),
        description: form.description.trim(),
        venue: form.venue.trim(),
        category: form.category,
        dateTime: new Date(form.dateTime).toISOString(),
        ticketPrice: Number(form.ticketPrice),
        totalSeats: Number(form.totalSeats),
      };
      if (editingId) {
        await eventsApi.update(editingId, payload);
        setNotice("Event updated.");
      } else {
        await eventsApi.create(payload);
        setNotice("Event created.");
      }
      resetForm();
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this event?")) return;
    setError(null);
    setNotice(null);
    try {
      await eventsApi.remove(id);
      setNotice("Event deleted.");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Delete failed");
    }
  }

  async function addSeats(id: string) {
    const value = Number(seatInputs[id]);
    if (!Number.isInteger(value) || value <= 0) {
      setError("Seats must be a positive whole number.");
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await eventsApi.addSeats(id, value);
      setSeatInputs((s) => ({ ...s, [id]: "" }));
      setNotice("Seats added.");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to add seats");
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Admin dashboard</h1>
          <p className="muted">Manage events and capacity.</p>
        </div>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <form className="card form-grid" onSubmit={onSubmit}>
        <h2>{editingId ? "Edit event" : "Create event"}</h2>
        <label className="field">
          <span>Event code</span>
          <input value={form.eventCode} onChange={(e) => onChange("eventCode", e.target.value)} required />
        </label>
        <label className="field">
          <span>Name</span>
          <input value={form.name} onChange={(e) => onChange("name", e.target.value)} required />
        </label>
        <label className="field field-full">
          <span>Description</span>
          <textarea value={form.description} onChange={(e) => onChange("description", e.target.value)} required rows={3} />
        </label>
        <label className="field">
          <span>Venue</span>
          <input value={form.venue} onChange={(e) => onChange("venue", e.target.value)} required />
        </label>
        <label className="field">
          <span>Category</span>
          <select value={form.category} onChange={(e) => onChange("category", e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Date & time</span>
          <input type="datetime-local" value={form.dateTime} onChange={(e) => onChange("dateTime", e.target.value)} required />
        </label>
        <label className="field">
          <span>Ticket price</span>
          <input type="number" min="0" step="0.01" value={form.ticketPrice} onChange={(e) => onChange("ticketPrice", e.target.value)} required />
        </label>
        <label className="field">
          <span>Total seats</span>
          <input type="number" min="1" step="1" value={form.totalSeats} onChange={(e) => onChange("totalSeats", e.target.value)} required />
        </label>
        <div className="form-actions field-full">
          <button className="btn btn-primary" disabled={busy} type="submit">{busy ? "Saving..." : editingId ? "Update event" : "Create event"}</button>
          {editingId && <button type="button" className="btn btn-ghost" onClick={resetForm}>Cancel edit</button>}
        </div>
      </form>

      <h2 className="section-title">All events</h2>
      {loading ? <p className="muted">Loading...</p> : (
        <div className="list">
          {events.map((ev) => (
            <div key={ev.id} className="card booking-row">
              <div>
                <div className="row-top">
                  <h3>{ev.name} <span className="muted small">({ev.eventCode})</span></h3>
                  <span className="pill">{ev.category}</span>
                </div>
                <p className="muted small">{ev.venue} • {new Date(ev.dateTime).toLocaleString()}</p>
                <p className="muted small">Price: ${Number(ev.ticketPrice).toFixed(2)} • Seats: {ev.availableSeats}/{ev.totalSeats} available</p>
              </div>
              <div className="admin-actions">
                <div className="inline-add">
                  <input type="number" min="1" step="1" placeholder="Add seats" value={seatInputs[ev.id] ?? ""} onChange={(e) => setSeatInputs((s) => ({ ...s, [ev.id]: e.target.value }))} />
                  <button className="btn btn-ghost" type="button" onClick={() => void addSeats(ev.id)}>Add</button>
                </div>
                <button className="btn btn-ghost" onClick={() => startEdit(ev)}>Edit</button>
                <button className="btn btn-danger" onClick={() => void remove(ev.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
