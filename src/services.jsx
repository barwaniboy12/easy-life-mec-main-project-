import {
  OMANI_PHONE_PATTERN,
  OMANI_PHONE_ERROR,
  OMANI_PHONE_PLACEHOLDER,
  normalizeOmaniPhone,
} from "./phoneValidation.js";
import { confirmInPage } from "./SiteDialogs.jsx";
import BookingSchedule from "./BookingSchedule.jsx";
import React from "react";
import {
  PaintRoller,
  Zap,
  Wrench,
  Hammer,
  AirVent,
  SprayCan,
  BugOff,
  Grid3X3,
  Trees,
  Anvil,
  Check,
} from "lucide-react";

import "./services.css";
import ProviderMatches from "./ProviderMatches.jsx";
import { api } from "./marketplaceApi";

export const services = [
  {
    id: "painting",
    name: "Painting",
    icon: PaintRoller,
    items: [
      "Interior painting",
      "Exterior painting",
      "Wall preparation",
      "Decorative painting",
    ],
  },
  {
    id: "electrical",
    name: "Electrical Work",
    icon: Zap,
    items: [
      "Electrical wiring",
      "Lighting installation",
      "Socket and switch repairs",
      "Electrical fault repairs",
    ],
  },
  {
    id: "plumbing",
    name: "Plumbing",
    icon: Wrench,
    items: [
      "Water leak repairs",
      "Pipe installation",
      "Drain unblocking",
      "Tap and sink repairs",
    ],
  },
  {
    id: "carpentry",
    name: "Carpentry",
    icon: Hammer,
    items: ["Furniture repairs", "Cabinet installation", "Woodwork", "Door repairs"],
  },
  {
    id: "air-conditioning",
    name: "Air Conditioning Maintenance",
    icon: AirVent,
    items: ["AC installation", "AC cleaning", "AC repairs", "Routine servicing"],
  },
  {
    id: "home-cleaning",
    name: "Home Cleaning",
    icon: SprayCan,
    items: ["General home cleaning", "Deep cleaning", "Carpet cleaning", "Window cleaning"],
  },
  {
    id: "pest-control",
    name: "Pest Control",
    icon: BugOff,
    items: ["Insect control", "Rodent control", "Termite treatment", "Pest prevention"],
  },
  {
    id: "tiling",
    name: "Tiling and Flooring",
    icon: Grid3X3,
    items: ["Floor tile installation", "Wall tiling", "Tile repairs", "Flooring replacement"],
  },
  {
    id: "gardening",
    name: "Gardening and Landscaping",
    icon: Trees,
    items: ["Garden maintenance", "Lawn mowing", "Tree trimming", "Planting and landscaping"],
  },
  {
    id: "metal-work",
    name: "Metal Work",
    icon: Anvil,
    items: ["Welding", "Metal fabrication", "Metal gate repairs", "Metal fence installation"],
  },
];

export default function Services() {
  return (
    <main className="hero services-page">
      {/* Original Background Decorations */}

      <div className="decor decor-left" aria-hidden="true" />
      <div className="decor decor-right" aria-hidden="true" />
      <div className="decor decor-ring" aria-hidden="true" />
      <div className="decor decor-lines" aria-hidden="true" />

      <section className="services-container">
        <h1>Our Services</h1>

        <p className="services-subtitle">
          Find trusted professionals for all your home maintenance needs.
        </p>

        <div className="all-services-grid">
          {services.map(({ id, name, icon: Icon, items }) => (
            <article className="service-detail-card" key={id}>
              <img
                className="service-work-photo"
                src={`/service-photos/${id}.jpg`}
                alt={`${name} professional at work`}
                loading="lazy"
              />

              <div className="service-detail-icon">
                <Icon size={38} strokeWidth={1.8} />
              </div>

              <h2>{name}</h2>

              <div className="service-divider"></div>

              <ul className="sub-services">
                {items.map((item) => (
                  <li key={item}>
                    <Check size={15} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <a className="book-now-button" href={`/booking?service=${id}`}>
                Book Now
              </a>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

/* Temporary booking destination until the application
   page is developed */

export function BookingPlaceholder() {
  const [message, setMessage] = React.useState("");
  const [taskSize, setTaskSize] = React.useState("");
  const [matches, setMatches] = React.useState(null);
  const [selectedProvider, setSelectedProvider] = React.useState(null);
  const [task, setTask] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const [account, setAccount] = React.useState(undefined);
  const [accountError, setAccountError] = React.useState("");
  const [sent, setSent] = React.useState(false);
  React.useEffect(() => {
    api("/api/accounts/me/")
      .then(setAccount)
      .catch((error) => {
        setAccount(null);
        if (error.status !== 401) {
          setAccountError("Unable to verify your login status. Please refresh and try again.");
        }
      });
  }, []);

  const serviceId = new URLSearchParams(window.location.search).get("service");

  const selectedService = services.find((service) => service.id === serviceId);

  if (!selectedService) {
    return (
      <main className="hero booking-page">
        <div className="booking-container">
          <h1>Please select a service</h1>
          <a className="book-now-button" href="/services">
            Back to Services
          </a>
        </div>
      </main>
    );
  }

  const Icon = selectedService.icon;
  const registeredPhone = normalizeOmaniPhone(account?.phone);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    if (!account) {
      setMessage("Please log in as a customer before submitting a task.");
      return;
    }
    if (!["customer", "worker", "firm"].includes(account.role)) {
      setMessage("This account cannot submit a booking.");
      return;
    }
    const values = new FormData(event.currentTarget);
    const contactPhone = normalizeOmaniPhone(values.get("contact_phone"));
    if (!contactPhone) {
      setMessage(OMANI_PHONE_ERROR);
      return;
    }
    values.set("contact_phone", contactPhone);
    values.set("service", serviceId);
    setBusy(true);
    try {
      const data = await api(
        `/api/marketplace/providers/?service=${encodeURIComponent(serviceId)}&task_size=${encodeURIComponent(values.get("taskSize"))}`
      );
      setTask(values);
      setMatches(data);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function sendRequest(profile, scheduledStart) {
    if (!task || busy) return;
    if (
      !(await confirmInPage(
        `Send your task request to ${profile.name} at ${profile.hourly_rate} OMR per hour?`
      ))
    )
      return;
    setBusy(true);
    setMessage("");
    task.set("provider_id", String(profile.id));
    task.set("expected_rate", profile.hourly_rate);
    task.set("scheduled_start", scheduledStart);
    try {
      await api("/api/marketplace/bookings/", task);
      setSent(true);
      setMatches(null);
      setTask(null);
      setSelectedProvider(null);
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="hero booking-page">
      {/* Background Decorations */}

      <div className="decor decor-left" aria-hidden="true" />
      <div className="decor decor-right" aria-hidden="true" />
      <div className="decor decor-ring" aria-hidden="true" />
      <div className="decor decor-lines" aria-hidden="true" />

      <section className="booking-container">
        <h1>Book a Service</h1>

        {/* Dynamic Service Icon and Name */}

        <div className="selected-service">
          <div className="selected-service-icon">
            <Icon size={35} strokeWidth={1.8} />
          </div>

          <h2>{selectedService.name}</h2>
        </div>

        <p className="booking-subtitle">
          Provide your task details so we can find the right worker for you.
        </p>

        {account === undefined ? (
          <p className="mp-note">Checking your account...</p>
        ) : accountError ? (
          <p className="mp-note" role="alert">
            {accountError}
          </p>
        ) : !account ? (
          <p className="mp-note">
            Please{" "}
            <a href={`/login?next=${encodeURIComponent("/booking?service=" + serviceId)}`}>
              log in
            </a>{" "}
            before requesting a booking.
          </p>
        ) : !["customer", "worker", "firm"].includes(account.role) ? (
          <p className="mp-note">This account cannot submit a booking.</p>
        ) : (
          <>
            <form
              style={{ display: matches || sent ? "none" : undefined }}
              onSubmit={handleSubmit}
              onChange={() => setMessage("")}
            >
              {/* Task Location */}

              <section className="booking-card">
                <h3>Task Location</h3>

                <div className="booking-field">
                  <label htmlFor="booking-phone">Contact Number</label>
                  <input
                    id="booking-phone"
                    name="contact_phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={12}
                    pattern={OMANI_PHONE_PATTERN}
                    title={OMANI_PHONE_ERROR}
                    placeholder={OMANI_PHONE_PLACEHOLDER}
                    defaultValue={registeredPhone}
                    readOnly={Boolean(registeredPhone)}
                    required
                  />
                  <p className="photo-help">
                    {registeredPhone
                      ? "Your registered number will be shared only with the assigned provider while the booking is pending or accepted."
                      : "Enter your Omani number. It will be saved to your account when the booking is sent and shared with the assigned provider while the booking is pending or accepted."}
                  </p>
                </div>

                <div className="booking-field">
                  <label htmlFor="city">City</label>
                  <input
                    id="city"
                    name="city"
                    type="text"
                    placeholder="Enter your city"
                    pattern={"[\\p{L}\\p{M} '\\-’]*\\p{L}[\\p{L}\\p{M} '\\-’]*"}
                    title="Enter a valid city name without numbers."
                    maxLength={150}
                    required
                  />
                </div>

                <div className="booking-field">
                  <label htmlFor="area">Area / Neighbourhood</label>
                  <input
                    id="area"
                    name="area"
                    type="text"
                    placeholder="Enter your area"
                    pattern={"[\\p{L}\\p{M} '\\-’]*\\p{L}[\\p{L}\\p{M} '\\-’]*"}
                    title="Enter a valid area name without numbers."
                    maxLength={150}
                    required
                  />
                </div>

                <div className="booking-field">
                  <label htmlFor="street">Street Name</label>
                  <input
                    id="street"
                    name="street"
                    type="text"
                    placeholder="Enter street name"
                    pattern={"[\\p{L}\\p{M}\\p{Nd} '\\-’]*\\p{L}[\\p{L}\\p{M}\\p{Nd} '\\-’]*"}
                    title="Enter a valid street name."
                    maxLength={200}
                  />
                </div>

                <div className="booking-row">
                  <div className="booking-field">
                    <label htmlFor="way">Way Number</label>
                    <input
                      id="way"
                      name="way"
                      type="text"
                      inputMode="numeric"
                      pattern={"\\p{Nd}+"}
                      placeholder="Enter way number"
                      title="Numbers only."
                      maxLength={80}
                    />
                  </div>

                  <div className="booking-field">
                    <label htmlFor="house">House / Apartment Number</label>
                    <input
                      id="house"
                      name="house"
                      type="text"
                      inputMode="numeric"
                      pattern={"\\p{Nd}+"}
                      placeholder="Enter house or unit number"
                      title="Numbers only."
                      maxLength={100}
                      required
                    />
                  </div>
                </div>
              </section>

              {/* Task Options */}

              <section className="booking-card">
                <h3>Task Options</h3>

                <fieldset className="task-size-options">
                  <legend>Task Size</legend>

                  <label className="task-option">
                    <input
                      type="radio"
                      name="taskSize"
                      value="small"
                      onChange={(e) => setTaskSize(e.target.value)}
                      required
                    />
                    Small — Estimated 1–2 hours
                  </label>

                  <label className="task-option">
                    <input
                      type="radio"
                      name="taskSize"
                      value="medium"
                      onChange={(e) => setTaskSize(e.target.value)}
                    />
                    Medium — Estimated 2–3 hours
                  </label>

                  <label className="task-option">
                    <input
                      type="radio"
                      name="taskSize"
                      value="large"
                      onChange={(e) => setTaskSize(e.target.value)}
                    />
                    Large — Estimated 4+ hours
                  </label>
                </fieldset>
              </section>

              {/* Task Details */}

              <section className="booking-card">
                <h3>Task Details</h3>

                <div className="booking-field">
                  <label htmlFor="task-description">Describe Your Task</label>

                  <textarea
                    id="task-description"
                    name="description"
                    placeholder="Tell us more about the work you need help with..."
                    rows="5"
                    required
                  />
                </div>

                <div className="booking-field">
                  <label htmlFor="task-photo">Upload a Photo (Optional)</label>

                  <input
                    id="task-photo"
                    name="photo"
                    type="file"
                    accept="image/jpeg,image/png"
                  />

                  <p className="photo-help">Accepted formats: JPG or PNG</p>
                </div>
              </section>

              <button
                type="submit"
                className="find-workers-button"
                disabled={busy || account === undefined}
              >
                {taskSize === "large" ? "View Maintenance Firms" : "View Available Workers"}
              </button>
            </form>
            {matches && !selectedProvider && (
              <ProviderMatches
                profiles={matches.profiles}
                kind={matches.kind}
                busy={busy}
                onSelect={(profile) => {
                  setSelectedProvider(profile);
                  setMessage("");
                }}
                onEdit={() => {
                  setMatches(null);
                  setMessage("");
                }}
              />
            )}

            {matches && selectedProvider && task && (
              <BookingSchedule
                profile={selectedProvider}
                taskSize={task.get("taskSize")}
                busy={busy}
                onBack={() => {
                  setSelectedProvider(null);
                  setMessage("");
                }}
                onBook={sendRequest}
              />
            )}
            {sent && (
              <div className="mp-panel">
                <h2>Booking Request Sent</h2>
                <p className="mp-muted">
                  Your selected provider has been notified. You can track their response in My
                  Bookings.
                </p>
                <a href="/my-bookings" className="mp-primary">
                  View My Bookings
                </a>
              </div>
            )}
            {message && (
              <p className="mp-message mp-error" role="alert">
                {message}
              </p>
            )}
          </>
        )}
      </section>
    </main>
  );
}
