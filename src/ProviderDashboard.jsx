import { confirmInPage } from "./SiteDialogs.jsx";
import React, { useEffect, useState } from "react";
import {
  BriefcaseBusiness,
  CalendarDays,
  Clock,
  CheckCircle,
  Wallet,
  UserRound,
  Building2,
  ImagePlus,
  Star,
} from "lucide-react";
import { api, SERVICE_NAMES, DAYS, money, displayDate } from "./marketplaceApi";
import BookingCards from "./BookingCards";
import "./Marketplace.css";

export function MarketShell({ children }) {
  return (
    <main className="hero mp-page">
      <div className="decor decor-left" aria-hidden="true" />
      <div className="decor decor-right" aria-hidden="true" />
      <div className="decor decor-ring" aria-hidden="true" />
      <div className="decor decor-lines" aria-hidden="true" />
      <div className="mp-container">{children}</div>
    </main>
  );
}

function ProfileEditor({ profile, setProfile }) {
  const [draft, setDraft] = useState(profile);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const patch = (key, value) => setDraft((previous) => ({ ...previous, [key]: value }));
  const toggle = (key, value) =>
    patch(
      key,
      draft[key].includes(value)
        ? draft[key].filter((x) => x !== value)
        : [...draft[key], value]
    );
  const updatePhotos = (next) => {
    setProfile(next);
    setDraft((old) => ({ ...old, id: next.id, photos: next.photos }));
  };
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const data = await api("/api/marketplace/profile/", draft);
      setDraft(data.profile);
      setProfile(data.profile);
      setMessage(data.message);
    } catch (err) {
      setMessage(err.message);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  async function upload(e, kind) {
    const image = e.target.files[0];
    e.target.value = "";
    if (!image) return;
    const form = new FormData();
    form.append("image", image);
    form.append("kind", kind);
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const data = await api("/api/marketplace/profile/photos/", form);
      updatePhotos(data.profile);
      setMessage(data.message);
    } catch (err) {
      setMessage(err.message);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  async function remove(id) {
    if (!(await confirmInPage("Remove this picture?"))) return;
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const data = await api(`/api/marketplace/profile/photos/${id}/delete/`, {});
      updatePhotos(data.profile);
      setMessage(data.message);
    } catch (err) {
      setMessage(err.message);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  const portrait = draft.photos.find((p) => p.kind === "portrait");
  const firm = draft.kind === "firm";
  return (
    <div className="mp-panel">
      <div className="mp-section-head">
        <h2>Manage Profile</h2>
        <span className="mp-status accepted">Verified</span>
      </div>
      <div className="mp-profile-header">
        {portrait ? (
          <img className="mp-avatar large" src={portrait.url} alt={draft.name} />
        ) : (
          <div className="mp-avatar large">
            {firm ? <Building2 size={38} /> : <UserRound size={38} />}
          </div>
        )}
        <div>
          <h3>{draft.name}</h3>
          <p className="mp-muted">
            {profile.published ? "Public profile" : "Draft — not yet visible to customers"}
          </p>
          <label className="mp-secondary mp-upload-label">
            {firm ? "Upload Company Logo" : "Upload Profile Picture"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={!draft.id || busy}
              onChange={(e) => upload(e, "portrait")}
            />
          </label>
          {portrait && (
            <button
              type="button"
              className="mp-danger mp-small"
              disabled={busy}
              onClick={() => remove(portrait.id)}
            >
              Remove
            </button>
          )}
        </div>
      </div>
      {!draft.id && <p className="mp-note">Save the profile first to enable image uploads.</p>}
      <form onSubmit={save} className="mp-form">
        <label>
          {firm ? "Company Name" : "Full Name"}
          <input value={draft.name} readOnly />
        </label>
        <label>
          About {firm ? "Your Company" : "Yourself"}
          <textarea
            required
            maxLength={5000}
            rows={4}
            value={draft.description}
            onChange={(e) => patch("description", e.target.value)}
          />
        </label>
        <div className="mp-form-row">
          <label>
            Service Location / Coverage
            <input
              required
              maxLength={255}
              value={draft.location}
              onChange={(e) => patch("location", e.target.value)}
            />
          </label>
          <label>
            {firm ? "Years in Business" : "Years of Experience"}
            <input
              required
              type="number"
              min="0"
              max="80"
              value={draft.years_experience}
              onChange={(e) => patch("years_experience", e.target.value)}
            />
          </label>
        </div>
        <fieldset className="mp-fieldset">
          <legend>Services Provided</legend>
          <div className="mp-checkbox-grid">
            {Object.entries(SERVICE_NAMES).map(([value, label]) => (
              <label key={value}>
                <input
                  type="checkbox"
                  checked={draft.services.includes(value)}
                  onChange={() => toggle("services", value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          Hourly Rate (OMR)
          <input
            type="number"
            required
            min="0.001"
            max="999"
            step="0.001"
            value={draft.hourly_rate}
            onChange={(e) => patch("hourly_rate", e.target.value)}
            placeholder="e.g. 5.000"
          />
        </label>
        <fieldset className="mp-fieldset">
          <legend>Availability</legend>
          <div className="mp-days">
            {DAYS.map((day) => (
              <button
                key={day}
                type="button"
                aria-pressed={draft.available_days.includes(day)}
                className={draft.available_days.includes(day) ? "active" : ""}
                onClick={() => toggle("available_days", day)}
              >
                {day}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="mp-form-row">
          <label>
            Start Time
            <select
              value={draft.working_start || ""}
              onChange={(e) => patch("working_start", e.target.value)}
              required
            >
              <option value="">Select start time</option>

              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={`${String(hour).padStart(2, "0")}:00`}>
                  {hour % 12 || 12} {hour < 12 ? "AM" : "PM"}
                </option>
              ))}
            </select>
          </label>

          <label>
            End Time
            <select
              value={draft.working_end || ""}
              onChange={(e) => patch("working_end", e.target.value)}
              required
            >
              <option value="">Select end time</option>

              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={`${String(hour).padStart(2, "0")}:00`}>
                  {hour % 12 || 12} {hour < 12 ? "AM" : "PM"}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Working Hours / Availability Notes
          <input
            maxLength={250}
            placeholder="e.g. 8 AM – 5 PM, Sunday to Thursday"
            value={draft.availability}
            onChange={(e) => patch("availability", e.target.value)}
          />
        </label>
        <label className="mp-check">
          <input
            type="checkbox"
            checked={draft.published}
            onChange={(e) => patch("published", e.target.checked)}
          />
          Make my profile visible to customers
        </label>
        <button className="mp-primary" disabled={busy}>
          {busy ? "Please wait..." : "Save Profile"}
        </button>
      </form>
      <div className="mp-photo-section">
        <h3>Portfolio Pictures</h3>
        <p className="mp-muted">Upload up to six pictures of your previous work.</p>
        <div className="mp-portfolio">
          {draft.photos
            .filter((p) => p.kind === "portfolio")
            .map((photo) => (
              <div key={photo.id}>
                <img src={photo.url} alt="Portfolio work" />
                <button
                  className="mp-danger mp-small"
                  disabled={busy}
                  onClick={() => remove(photo.id)}
                >
                  Remove
                </button>
              </div>
            ))}
        </div>
        <label className="mp-secondary mp-upload-label">
          <ImagePlus size={18} /> Add Portfolio Picture
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={!draft.id || busy}
            onChange={(e) => upload(e, "portfolio")}
          />
        </label>
      </div>
      {message && (
        <p role="status" className={`mp-message ${failed ? "mp-error" : ""}`}>
          {message}
        </p>
      )}
    </div>
  );
}

const tabs = [
  ["dashboard", "Dashboard"],
  ["profile", "My Profile"],
  ["bookings", "Manage Bookings"],
  ["reviews", "Reviews"],
];
export default function ProviderDashboard({ kind }) {
  const initialTab = new URLSearchParams(location.search).get("tab");
  const [tab, setTab] = useState(
    tabs.some(([k]) => k === initialTab) ? initialTab : "dashboard"
  );
  const [profile, setProfile] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  async function load() {
    setError("");
    try {
      const [profileResponse, dashboardResponse, bookingsResponse] = await Promise.all([
        api("/api/marketplace/profile/"),
        api("/api/marketplace/dashboard/"),
        api("/api/marketplace/bookings/?view=provider"),
      ]);
      if (profileResponse.profile.kind !== kind)
        throw new Error("This dashboard belongs to a different account role.");
      setProfile(profileResponse.profile);
      setDashboard(dashboardResponse);
      setBookings(bookingsResponse.bookings);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, [kind]);
  function changeTab(next) {
    setTab(next);
    window.history.replaceState(null, "", `?tab=${next}`);
  }
  async function updateBooking(booking) {
    setBookings((previous) => previous.map((b) => (b.id === booking.id ? booking : b)));
    try {
      setDashboard(await api("/api/marketplace/dashboard/"));
    } catch (e) {
      setError(e.message);
    }
  }
  const label = kind === "firm" ? "Maintenance Firm" : "Worker";
  const stats = dashboard?.stats;
  return (
    <MarketShell>
      <div className="mp-page-title">
        <h1>{label} Dashboard</h1>
        {profile && <p>Welcome, {profile.name}</p>}
      </div>
      {loading ? (
        <div className="mp-panel mp-empty">Loading dashboard...</div>
      ) : error && !profile ? (
        <div className="mp-panel mp-empty">
          <p role="alert">{error}</p>
          <a href="/login" className="mp-secondary">
            Log in
          </a>
        </div>
      ) : (
        profile && (
          <>
            <nav className="mp-tabs" aria-label="Dashboard pages">
              {tabs.map(([key, name]) => (
                <button
                  key={key}
                  type="button"
                  className={tab === key ? "active" : ""}
                  aria-current={tab === key ? "page" : undefined}
                  onClick={() => changeTab(key)}
                >
                  {name}
                </button>
              ))}
            </nav>
            {error && (
              <p className="mp-message mp-error" role="alert">
                {error}
              </p>
            )}
            {tab === "dashboard" && (
              <>
                {!profile.published && (
                  <div className="mp-banner">
                    <div>
                      <strong>Create your public profile</strong>
                      <p>
                        Choose your services, hourly rate and availability to appear in
                        customer searches.
                      </p>
                    </div>
                    <button className="mp-primary" onClick={() => changeTab("profile")}>
                      Manage Profile
                    </button>
                  </div>
                )}
                <div className="mp-stat-grid">
                  {[
                    [Clock, "Pending Requests", stats?.pending],
                    [CalendarDays, "Active Bookings", stats?.active],
                    [CheckCircle, "Completed Jobs", stats?.completed],
                    [Wallet, "Calculated Earnings", money(stats?.earnings)],
                  ].map(([Icon, title, value]) => (
                    <div className="mp-panel mp-stat" key={title}>
                      <Icon size={24} />
                      <span>{title}</span>
                      <strong>{value ?? 0}</strong>
                    </div>
                  ))}
                </div>
                <p className="mp-muted mp-earnings-note">
                  Calculated from completed bookings and provider-reported hours; not a payment
                  balance.
                </p>
                <div className="mp-panel">
                  <div className="mp-section-head">
                    <h2>Recent Booking Requests</h2>
                    <button className="mp-secondary" onClick={() => changeTab("bookings")}>
                      Manage Bookings
                    </button>
                  </div>
                  {bookings.length ? (
                    bookings.slice(0, 4).map((b) => (
                      <div className="mp-recent" key={b.id}>
                        <div className="mp-avatar small">
                          <BriefcaseBusiness size={22} />
                        </div>
                        <div>
                          <strong>{b.service}</strong>
                          <p className="mp-muted">
                            {b.customer} · {b.city}
                          </p>
                        </div>
                        <span className={`mp-status ${b.status}`}>{b.status}</span>
                      </div>
                    ))
                  ) : (
                    <p className="mp-empty">No bookings yet.</p>
                  )}
                </div>
              </>
            )}
            {tab === "profile" && (
              <ProfileEditor
                key={roleKey(profile)}
                profile={profile}
                setProfile={setProfile}
              />
            )}
            {tab === "bookings" && (
              <>
                <div className="mp-section-head">
                  <h2>Manage Bookings</h2>
                  <button className="mp-secondary" onClick={load}>
                    Refresh
                  </button>
                </div>
                <BookingCards
                  bookings={bookings}
                  perspective="provider"
                  onChange={updateBooking}
                />
              </>
            )}
            {tab === "reviews" && (
              <div className="mp-panel">
                <h2>Customer Reviews</h2>
                {dashboard.reviews.length ? (
                  dashboard.reviews.map((r) => (
                    <div className="mp-review-row" key={r.booking_id}>
                      <span>
                        <Star size={17} /> {r.rating}/5
                      </span>
                      <strong>{r.customer}</strong>
                      <p>{r.comment || "No written feedback."}</p>
                      <small>{displayDate(r.created_at)}</small>
                    </div>
                  ))
                ) : (
                  <div className="mp-empty">
                    No reviews yet. Customer feedback will appear after completed bookings.
                  </div>
                )}
              </div>
            )}
          </>
        )
      )}
    </MarketShell>
  );
}
function roleKey(profile) {
  return profile.kind;
}

export function CustomerBookings() {
  const [bookings, setBookings] = useState([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  async function load() {
    setError("");
    try {
      const data = await api("/api/marketplace/bookings/?view=customer");
      setBookings(data.bookings);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  return (
    <MarketShell>
      <div className="mp-section-head mp-page-title">
        <div>
          <h1>My Bookings</h1>
          <p>Track your requests and completed jobs.</p>
        </div>
        <button className="mp-secondary" onClick={load}>
          Refresh
        </button>
      </div>
      {loading ? (
        <div className="mp-panel mp-empty">Loading bookings...</div>
      ) : error ? (
        <div className="mp-panel mp-empty" role="alert">
          {error} <a href="/login">Log in</a>
        </div>
      ) : (
        <BookingCards
          bookings={bookings}
          perspective="customer"
          onChange={(updated) =>
            setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)))
          }
        />
      )}
      <a href="/services" className="mp-secondary mp-back">
        Book another service
      </a>
    </MarketShell>
  );
}
