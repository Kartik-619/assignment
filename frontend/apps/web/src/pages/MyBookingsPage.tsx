import { useEffect, useState } from "react";
import { bookingsApi, ApiError } from "../api";
import type { Booking } from "../types";

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await bookingsApi.mine();
      setBookings(res.data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load bookings");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function cancel(id: string) {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await bookingsApi.cancel(id);
      setNotice("Booking cancelled.");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Cancellation failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>My bookings</h1>
          <p className="muted">Your ticket bookings and status.</p>
        </div>
      </div>
      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}
      {loading ? <p className="muted">Loading...</p> : bookings.length === 0 ? (
        <div className="card empty">You have no bookings yet.</div>
      ) : (
        <div className="list">
          {bookings.map((b) => (
            <div key={b.id} className="card booking-row">
              <div>
                <div className="row-top">
                  <h3>{b.event?.name ?? "Event"}</h3>
                  <span className={`pill ${b.status === "CANCELLED" ? "pill-muted" : "pill-ok"}`}>{b.status}</span>
                </div>
                <p className="muted small">
                  {b.event ? `${b.event.venue} • ${new Date(b.event.dateTime).toLocaleString()}` : "Event details unavailable"}
                </p>
                <p className="muted small">Tickets: {b.tickets} • Total: ${Number(b.totalPrice).toFixed(2)} • Booked: {new Date(b.bookedAt).toLocaleString()}</p>
                {b.cancelledAt && <p className="muted small">Cancelled: {new Date(b.cancelledAt).toLocaleString()}</p>}
              </div>
              <div>
                {b.status === "CONFIRMED" && (
                  <button className="btn btn-danger" disabled={busyId === b.id} onClick={() => void cancel(b.id)}>
                    {busyId === b.id ? "Cancelling..." : "Cancel booking"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
