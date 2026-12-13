import { useEffect, useMemo, useState } from "react";
import { eventsApi, bookingsApi, ApiError } from "../api";
import type { Event } from "../types";
import { useAuth } from "../auth";

const CATEGORIES = ["", "CONCERT", "CONFERENCE", "SPORTS", "THEATRE", "OTHER"] as const;

export function EventsPage() {
  const { user } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [venue, setVenue] = useState("");
  const [category, setCategory] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  const [bookingEventId, setBookingEventId] = useState<string | null>(null);
  const [tickets, setTickets] = useState(1);
  const [bookingBusy, setBookingBusy] = useState(false);

  const hasFilters = useMemo(
    () => [name, venue, category, minPrice, maxPrice].some((v) => v !== ""),
    [name, venue, category, minPrice, maxPrice]
  );

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const params = { name, venue, category, minPrice, maxPrice, page: 1, limit: 50 };
      const res = hasFilters ? await eventsApi.search(params) : await eventsApi.list({ page: 1, limit: 50 });
      setEvents(res.data);
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
      else setError("Could not load events. Make sure the backend API is running on http://localhost:3000.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSearch(e: React.FormEvent) {
    e.preventDefault();
    await load();
  }

  function openBooking(eventId: string) {
    setBookingEventId(eventId);
    setTickets(1);
    setNotice(null);
    setError(null);
  }

  async function confirmBooking() {
    if (!bookingEventId) return;
    setBookingBusy(true);
    setError(null);
    try {
      const res = await bookingsApi.book(bookingEventId, tickets);
      setNotice(`Booked ${res.data.tickets} ticket(s). Total: $${Number(res.data.totalPrice).toFixed(2)}`);
      setBookingEventId(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Booking failed");
    } finally {
      setBookingBusy(false);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Discover events</h1>
          <p className="muted">Find and book upcoming events.</p>
        </div>
      </div>

      <form className="card filters" onSubmit={onSearch}>
        <input placeholder="Search by name" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Venue" value={venue} onChange={(e) => setVenue(e.target.value)} />
        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c || "All categories"}</option>
          ))}
        </select>
        <input placeholder="Min price" type="number" min="0" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
        <input placeholder="Max price" type="number" min="0" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
        <button className="btn btn-primary" type="submit">Search</button>
        <button className="btn btn-ghost" type="button" onClick={() => { setName(""); setVenue(""); setCategory(""); setMinPrice(""); setMaxPrice(""); setTimeout(() => void load(), 0); }}>Clear</button>
      </form>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}
      {loading ? <p className="muted">Loading events...</p> : events.length === 0 ? (
        <div className="card empty">No upcoming events found. {user?.role === "ADMIN" ? "Create one from the Admin dashboard." : ""}</div>
      ) : (
        <div className="grid">
          {events.map((ev) => (
            <article key={ev.id} className="card event-card">
              <div className="event-top">
                <span className="pill">{ev.category}</span>
                <span className="muted small">{new Date(ev.dateTime).toLocaleString()}</span>
              </div>
              <h3>{ev.name}</h3>
              <p className="muted">{ev.description}</p>
              <div className="meta">
                <span>Venue: {ev.venue}</span>
                <span>Price: ${Number(ev.ticketPrice).toFixed(2)}</span>
                <span>Seats: {ev.availableSeats} / {ev.totalSeats} available</span>
              </div>
              <div className="event-actions">
                {user ? (
                  <button className="btn btn-primary" disabled={ev.availableSeats <= 0} onClick={() => openBooking(ev.id)}>
                    {ev.availableSeats <= 0 ? "Sold out" : "Book tickets"}
                  </button>
                ) : (
                  <span className="muted small">Sign in to book</span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {bookingEventId && (
        <div className="modal-backdrop" onClick={() => !bookingBusy && setBookingEventId(null)}>
          <div className="modal card" onClick={(e) => e.stopPropagation()}>
            <h2>Book tickets</h2>
            <p className="muted">How many tickets do you want?</p>
            <label className="field">
              <span>Tickets</span>
              <input type="number" min={1} step={1} value={tickets} onChange={(e) => setTickets(Number(e.target.value))} />
            </label>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setBookingEventId(null)} disabled={bookingBusy}>Cancel</button>
              <button className="btn btn-primary" onClick={() => void confirmBooking()} disabled={bookingBusy || tickets < 1}>
                {bookingBusy ? "Booking..." : "Confirm booking"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
