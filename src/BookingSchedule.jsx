import React, { useState, useEffect } from "react";
import { api, money } from "./marketplaceApi";
import "./Marketplace.css";

function omanDate(offset = 0) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Muscat",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  const day = new Date(
    Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day))
  );

  day.setUTCDate(day.getUTCDate() + offset);

  return day.toISOString().slice(0, 10);
}

export default function BookingSchedule({ profile, taskSize, onBack, onBook, busy }) {
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (!selectedDate) return;

    let cancelled = false;

    async function loadSlots() {
      setLoading(true);
      setSelectedTime("");
      setSlots([]);
      setError("");

      try {
        const data = await api(
          `/api/marketplace/providers/${profile.id}/slots/?date=${selectedDate}&task_size=${taskSize}`
        );

        if (!cancelled) {
          setSlots(data.slots);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadSlots();

    return () => {
      cancelled = true;
    };
  }, [selectedDate, profile.id, taskSize, refresh]);

  return (
    <section className="mp-panel mp-match">
      <div className="mp-section-head">
        <h2>Choose an Available Time</h2>

        <button type="button" className="mp-secondary" onClick={onBack} disabled={busy}>
          Back to Profiles
        </button>
      </div>

      <h3>{profile.name}</h3>

      <p className="mp-muted">{money(profile.hourly_rate)} / hour</p>

      <p className="mp-muted">Working days: {profile.available_days.join(", ")}</p>

      <div className="mp-form">
        <label>
          Select Date
          <input
            type="date"
            min={omanDate()}
            max={omanDate(60)}
            value={selectedDate}
            disabled={busy}
            onChange={(e) => {
              setSelectedDate(e.target.value);
              setSelectedTime("");
            }}
          />
        </label>

        {loading ? (
          <p>Checking available times...</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : selectedDate && slots.length === 0 ? (
          <p className="mp-note">
            No times are available on this date. Please select another day.
          </p>
        ) : (
          selectedDate && (
            <>
              <h3>Available Times</h3>

              <div className="mp-days">
                {slots.map((slot) => (
                  <button
                    type="button"
                    key={slot.value}
                    className={selectedTime === slot.value ? "active" : ""}
                    disabled={busy}
                    onClick={() => setSelectedTime(slot.value)}
                  >
                    {slot.label}
                  </button>
                ))}
              </div>
            </>
          )
        )}

        {selectedDate && (
          <button
            type="button"
            className="mp-secondary"
            disabled={loading || busy}
            onClick={() => setRefresh((value) => value + 1)}
          >
            Refresh Available Times
          </button>
        )}

        <button
          type="button"
          className="mp-primary"
          disabled={!selectedTime || loading || busy}
          onClick={() => onBook(profile, selectedTime)}
        >
          {busy ? "Submitting..." : "Send Booking Request"}
        </button>
      </div>
    </section>
  );
}
