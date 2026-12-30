import { confirmInPage } from "./SiteDialogs.jsx";
import React, { useState } from "react";
import { api, displayDate, money } from "./marketplaceApi";
import { CalendarDays, MapPin, UserRound, Star } from "lucide-react";
function bookingSchedule(start, end) {
  if (!start || !end) {
    return "Not scheduled";
  }

  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Muscat",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(start));

  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Muscat",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  return `${date}, ${time.format(new Date(start))} - ${time.format(new Date(end))}`;
}
function BookingCard({ booking, perspective, onChange }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [hours, setHours] = useState("");
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  const provider = perspective === "provider";

  async function action(action) {
    if (action === "cancel" && !(await confirmInPage("Cancel this booking?"))) return;
    if (action === "reject" && !(await confirmInPage("Reject this booking request?"))) return;
    if (
      action === "complete" &&
      !(await confirmInPage("Mark this job completed with the entered hours?"))
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      const data = await api(`/api/marketplace/bookings/${booking.id}/action/`, {
        action,
        actual_hours: hours,
      });
      onChange(data.booking);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  async function review(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const data = await api(`/api/marketplace/bookings/${booking.id}/review/`, {
        rating: Number(rating),
        comment,
      });
      onChange({ ...booking, review: data.review });
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="mp-panel mp-booking">
      <div className="mp-section-head">
        <div>
          <h3>{booking.service}</h3>
          <p className="mp-muted">
            Request #{booking.id} · {displayDate(booking.created_at)}
          </p>
        </div>
        <span className={`mp-status ${booking.status}`}>{booking.status}</span>
      </div>
      <div className="mp-booking-info">
        <p>
          <UserRound size={16} />
          <span>
            {provider ? "Customer" : "Provider"}:{" "}
            <strong>{provider ? booking.customer : booking.provider}</strong>
          </span>
        </p>
        <p>
          <MapPin size={16} />
          <span>
            {booking.city}, {booking.area}
          </span>
        </p>
        <p>
          <CalendarDays size={16} />
          <span>Estimated duration: {booking.duration}</span>
        </p>
        <p>
          <CalendarDays size={16} />
          <span>
            Scheduled: {bookingSchedule(booking.scheduled_start, booking.scheduled_end)}
          </span>
        </p>
        <p>
          <strong>{money(booking.hourly_rate)} / hour</strong>
        </p>
      </div>
      <details
        className="mp-details"
        open={booking.status === "pending" || booking.status === "accepted"}
      >
        <summary>View task details</summary>
        <div className="mp-task-details">
          <p>
            <strong>Task:</strong> {booking.description}
          </p>
          {provider && ["pending", "accepted"].includes(booking.status) && (
            <p>
              <strong>Customer phone:</strong>{" "}
              {booking.customer_phone ? (
                <a href={`tel:${booking.customer_phone}`}>{booking.customer_phone}</a>
              ) : (
                "Not provided"
              )}
            </p>
          )}
          {booking.address_visible ? (
            <p>
              <strong>Address:</strong>{" "}
              {[
                booking.street,
                booking.way && "Way " + booking.way,
                booking.house && "House / unit " + booking.house,
              ]
                .filter(Boolean)
                .join(", ") || "—"}
            </p>
          ) : (
            <p className="mp-muted">
              Exact street, way and building details are available after acceptance.
            </p>
          )}
          {booking.photo_url && (
            <a href={booking.photo_url} target="_blank" rel="noreferrer">
              <img
                className="mp-task-photo"
                src={booking.photo_url}
                alt="Customer task photo"
              />
            </a>
          )}
          {booking.actual_hours != null && (
            <p>
              <strong>Reported hours:</strong> {booking.actual_hours} ·{" "}
              <strong>Calculated total:</strong> {money(booking.total_omr)}
            </p>
          )}
        </div>
      </details>
      {provider && booking.status === "pending" && (
        <div className="mp-actions">
          <button className="mp-primary" disabled={busy} onClick={() => action("accept")}>
            Accept
          </button>
          <button className="mp-danger" disabled={busy} onClick={() => action("reject")}>
            Reject
          </button>
        </div>
      )}
      {provider && booking.status === "accepted" && (
        <form
          className="mp-completion"
          onSubmit={(e) => {
            e.preventDefault();
            action("complete");
          }}
        >
          <label>
            Actual hours worked
            <input
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              type="number"
              min="0.01"
              max="1000"
              step="0.01"
              required
              placeholder="e.g. 2.5"
            />
          </label>
          <button className="mp-primary" disabled={busy}>
            Mark Complete
          </button>
        </form>
      )}
      {!provider && ["pending", "accepted"].includes(booking.status) && (
        <div className="mp-actions">
          <button className="mp-danger" disabled={busy} onClick={() => action("cancel")}>
            Cancel Booking
          </button>
        </div>
      )}
      {!provider && booking.status === "completed" && !booking.review && (
        <form className="mp-review-form" onSubmit={review}>
          <h4>Review this service</h4>
          <label>
            Rating
            <select value={rating} onChange={(e) => setRating(e.target.value)}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 5
                </option>
              ))}
            </select>
          </label>
          <label>
            Feedback
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1500}
              rows={3}
              placeholder="Share your experience (optional)"
            />
          </label>
          <button className="mp-primary" disabled={busy}>
            Submit Review
          </button>
        </form>
      )}
      {booking.review && (
        <div className="mp-review">
          <Star size={17} />
          <strong>{booking.review.rating}/5</strong>
          <p>{booking.review.comment || "No written feedback."}</p>
        </div>
      )}
      {message && (
        <p role="alert" className="mp-message mp-error">
          {message}
        </p>
      )}
    </article>
  );
}

export default function BookingCards({ bookings, perspective, onChange }) {
  const [filter, setFilter] = useState("all");
  const options = [
    ["all", "All"],
    ["pending", "Pending"],
    ["accepted", "Ongoing"],
    ["completed", "Completed"],
    ["rejected", "Rejected"],
    ["cancelled", "Cancelled"],
  ];
  const shown = bookings.filter((b) => filter === "all" || b.status === filter);
  return (
    <div className="mp-bookings">
      <div className="mp-tabs mp-filter">
        {options.map(([key, label]) => (
          <button
            type="button"
            key={key}
            className={filter === key ? "active" : ""}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {shown.length ? (
        shown.map((b) => (
          <BookingCard key={b.id} booking={b} perspective={perspective} onChange={onChange} />
        ))
      ) : (
        <div className="mp-panel mp-empty">No bookings in this category.</div>
      )}
    </div>
  );
}
