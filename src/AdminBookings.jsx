import React, { useEffect, useRef, useState } from "react";
import { api, money } from "./marketplaceApi";
import { confirmInPage } from "./SiteDialogs.jsx";
import "./AdminBookings.css";

const filters = [
  ["all", "All Bookings"],
  ["pending", "Pending"],
  ["accepted", "Accepted"],
  ["completed", "Completed"],
  ["rejected", "Rejected"],
  ["cancelled", "Cancelled"],
];

const statusNames = Object.fromEntries(filters);
const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Muscat",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Muscat",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function displaySchedule(booking) {
  if (!booking.scheduled_start) return "Not scheduled";
  const start = new Date(booking.scheduled_start);
  if (Number.isNaN(start.getTime())) return "Not scheduled";
  const end = booking.scheduled_end ? new Date(booking.scheduled_end) : null;
  const endText =
    end && !Number.isNaN(end.getTime())
      ? ` – ${dateFormat.format(end) !== dateFormat.format(start) ? dateFormat.format(end) + ", " : ""}${timeFormat.format(end)}`
      : "";
  return `${dateFormat.format(start)}, ${timeFormat.format(start)}${endText}`;
}

function BookingRow({ booking, busy, onCancel }) {
  const address = [
    booking.street,
    booking.way && `Way ${booking.way}`,
    booking.house && `House / apartment ${booking.house}`,
  ]
    .filter(Boolean)
    .join(", ");
  const cancellable = ["pending", "accepted"].includes(booking.status);

  return (
    <article className="admin-booking-row">
      <div className="admin-booking-top">
        <div className="account-details">
          <h3>
            {booking.service} — Booking #{booking.id}
          </h3>
          <p>Customer: {booking.customer}</p>
          <p>
            {booking.provider_kind === "firm" ? "Maintenance Firm" : "Worker"}:{" "}
            {booking.provider}
          </p>
          <p className="admin-booking-date">{displaySchedule(booking)}</p>
        </div>
        <div className="admin-booking-actions">
          <span className={`admin-booking-status ${booking.status}`}>
            {statusNames[booking.status] || booking.status}
          </span>
          {cancellable && (
            <button
              type="button"
              className="delete-button"
              onClick={() => onCancel(booking)}
              disabled={busy}
            >
              Cancel Booking
            </button>
          )}
        </div>
      </div>

      <details className="admin-booking-details">
        <summary>View Booking</summary>
        <div className="admin-booking-info">
          <p>
            <strong>Customer email:</strong> {booking.customer_email}
          </p>
          <p>
            <strong>Provider email:</strong> {booking.provider_email}
          </p>
          <p>
            <strong>Location:</strong>{" "}
            {[booking.city, booking.area].filter(Boolean).join(", ")}
          </p>
          {address && (
            <p>
              <strong>Address:</strong> {address}
            </p>
          )}
          <p>
            <strong>Estimated duration:</strong> {booking.duration}
          </p>
          <p>
            <strong>Hourly rate:</strong> {money(booking.hourly_rate)}
          </p>
          {booking.actual_hours != null && (
            <p>
              <strong>Actual hours:</strong> {booking.actual_hours}
            </p>
          )}
          {booking.total_omr != null && (
            <p>
              <strong>Calculated total:</strong> {money(booking.total_omr)}
            </p>
          )}
          <p className="admin-booking-description">
            <strong>Task:</strong> {booking.description}
          </p>
        </div>
      </details>
    </article>
  );
}

export default function AdminBookings() {
  const [selectedStatus, setSelectedStatus] = useState("all");
  // Keep the requested page and server response separate so filtered counts
  // are refreshed correctly after cancellation.
  const [requestedPage, setRequestedPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const actionPending = useRef(false);

  useEffect(() => {
    let active = true;
    setData(null);
    setLoading(true);
    setError("");
    async function load() {
      try {
        const result = await api(
          `/api/marketplace/admin/bookings/?status=${encodeURIComponent(selectedStatus)}&page=${requestedPage}`
        );
        if (active) setData(result);
      } catch (err) {
        if (active) setError(err.message || "Unable to load bookings.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [selectedStatus, requestedPage, revision]);

  async function cancelBooking(booking) {
    if (actionPending.current) return;
    actionPending.current = true;
    setBusy(true);
    try {
      const confirmed = await confirmInPage(
        `Cancel booking #${booking.id}? The customer and provider will be notified.`
      );
      if (!confirmed) return;
      setMessage("");
      setError("");
      const result = await api(`/api/marketplace/admin/bookings/${booking.id}/cancel/`, {});
      setMessage(result.message || "Booking cancelled successfully.");
      // Remove/replace the row immediately, then refresh the server-filtered list.
      setData((previous) =>
        previous
          ? {
              ...previous,
              bookings: previous.bookings.flatMap((row) =>
                row.id !== booking.id
                  ? [row]
                  : selectedStatus === "all" || selectedStatus === "cancelled"
                    ? [result.booking]
                    : []
              ),
            }
          : previous
      );
      setRevision((previous) => previous + 1);
    } catch (err) {
      setError(err.message || "Unable to cancel the booking.");
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  }

  function changeFilter(status) {
    if (busy || status === selectedStatus) return;
    setMessage("");
    setRequestedPage(1);
    setSelectedStatus(status);
  }

  function changePage(next) {
    if (busy || loading) return;
    setMessage("");
    setRequestedPage(next);
  }

  return (
    <section className="accounts-card admin-bookings" aria-labelledby="admin-bookings-title">
      <div className="accounts-header">
        <h2 id="admin-bookings-title">Booking Management</h2>
        {data && (
          <span>
            {data.total} {data.total === 1 ? "Booking" : "Bookings"}
          </span>
        )}
      </div>

      <div className="filter-buttons">
        {filters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`filter-button ${selectedStatus === value ? "active-filter" : ""}`}
            aria-pressed={selectedStatus === value}
            onClick={() => changeFilter(value)}
            disabled={busy}
          >
            {label}
          </button>
        ))}
      </div>

      {message && (
        <p className="admin-booking-message" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="admin-booking-message admin-booking-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="empty-message">Loading bookings...</div>
      ) : data ? (
        <>
          {data.bookings.length ? (
            data.bookings.map((booking) => (
              <BookingRow
                key={booking.id}
                booking={booking}
                busy={busy}
                onCancel={cancelBooking}
              />
            ))
          ) : (
            <div className="empty-message">No bookings found in this category.</div>
          )}

          <div className="pagination">
            <p>
              Showing {data.total ? (data.page - 1) * 4 + 1 : 0} –{" "}
              {data.total ? Math.min(data.page * 4, data.total) : 0} of {data.total} bookings
            </p>
            <div className="pagination-buttons">
              <button
                type="button"
                disabled={busy || data.page <= 1}
                onClick={() => changePage(data.page - 1)}
              >
                Previous
              </button>
              <span>
                {data.page} / {data.total_pages}
              </span>
              <button
                type="button"
                disabled={busy || data.page >= data.total_pages}
                onClick={() => changePage(data.page + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="empty-message">
          <button
            type="button"
            className="edit-button"
            onClick={() => setRevision((previous) => previous + 1)}
          >
            Retry
          </button>
        </div>
      )}
    </section>
  );
}
