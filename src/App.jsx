import { SiteErrorNotice } from "./SiteDialogs.jsx";
import ProviderDashboard, { CustomerBookings } from "./ProviderDashboard.jsx";
import Notifications from "./Notifications.jsx";
import Worker from "./worker.jsx";
import Admin from "./Admin.jsx";
import Auth from "./Auth.jsx";
import { TermsOfService, PrivacyPolicy } from "./LegalPages.jsx";
import Services, { BookingPlaceholder, services as serviceCatalog } from "./services.jsx";
import React, { useState, useEffect } from "react";
import CoverageMap from "./CoverageMap.jsx";
import Collaborate from "./Collaborate.jsx";
import { SiX, SiInstagram, SiTiktok, SiFacebook } from "react-icons/si";
import {
  Search,
  Wrench,
  Zap,
  Hammer,
  PaintRoller,
  ShieldCheck,
  CircleHelp,
  Bell,
} from "lucide-react";

const services = [
  { name: "Painting", icon: PaintRoller, description: "Refresh your walls and rooms" },
  { name: "Electrical Work", icon: Zap, description: "Find help with electrical jobs" },
  { name: "Plumbing", icon: Wrench, description: "Fix leaks and plumbing issues" },
  { name: "Carpentry", icon: Hammer, description: "Repairs, shelves and woodwork" },
];

// The home search uses the same services and sub-services as the booking page.
const searchKeywords = {
  painting: ["paint", "painter", "wall painting"],
  electrical: ["electrician", "electricity", "wiring", "lighting"],
  plumbing: ["plumber", "water leak", "pipe", "tap", "sink"],
  carpentry: ["carpenter", "woodwork", "furniture"],
  "air-conditioning": ["ac", "air conditioner", "ac repair"],
  "home-cleaning": ["cleaner", "cleaning", "house cleaning"],
  "pest-control": ["pests", "insects", "cockroaches", "termites"],
  tiling: ["tiles", "floor tiles", "flooring"],
  gardening: ["gardener", "garden", "landscaping"],
  "metal-work": ["metal", "welder", "welding"],
};

function normalizeSearch(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const searchOptions = serviceCatalog.flatMap((service) => [
  {
    id: service.id,
    name: service.name,
    category: service.name,
    terms: [service.name, service.id, ...(searchKeywords[service.id] || [])],
  },
  ...service.items.map((name) => ({
    id: service.id,
    name,
    category: service.name,
    terms: [name],
  })),
]);

function matchSearchTerm(query, value) {
  const term = normalizeSearch(value);
  if (term === query) return 0;
  if (term.startsWith(query)) return 1;
  if (term.includes(query)) return 2;
  if (` ${query} `.includes(` ${term} `)) return 3;
  return Infinity;
}

function getSearchSuggestions(value) {
  const query = normalizeSearch(value);
  if (!query) return [];

  return searchOptions
    .map((option) => ({
      ...option,
      score: Math.min(...option.terms.map((term) => matchSearchTerm(query, term))),
    }))
    .filter((option) => Number.isFinite(option.score))
    .sort((a, b) => a.score - b.score);
}

// Remember only the appearance of the last server-confirmed navbar in this tab.
const NAVBAR_CACHE_KEY = "easyLife.navbar.v1";

function readNavbarHint() {
  try {
    const hint = JSON.parse(sessionStorage.getItem(NAVBAR_CACHE_KEY));
    if (hint && ["customer", "worker", "firm", "admin"].includes(hint.role)) {
      return {
        role: hint.role,
        worker: hint.worker === true,
        firm: hint.firm === true,
      };
    }
  } catch {
    // Storage may be unavailable; session verification still works.
  }
  return null;
}

function saveNavbarHint(hint) {
  try {
    if (hint) {
      sessionStorage.setItem(NAVBAR_CACHE_KEY, JSON.stringify(hint));
    } else {
      sessionStorage.removeItem(NAVBAR_CACHE_KEY);
    }
  } catch {
    // The cache is optional and does not grant access to any account.
  }
}

export default function App() {
  const [logoutError, setLogoutError] = React.useState("");
  const [search, setSearch] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchNotice, setSearchNotice] = useState("");
  const suggestions = getSearchSuggestions(search);
  const [activeService, setActiveService] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [authStatus, setAuthStatus] = useState("checking");
  const [navbarHint, setNavbarHint] = useState(readNavbarHint);
  const navRole = authStatus === "checking" ? navbarHint?.role : currentUser?.role;
  const applicationFlags =
    navbarHint?.role === "customer" ? navbarHint : { worker: false, firm: false };

  // Django remains the source of truth on every page load.
  useEffect(() => {
    const controller = new AbortController();
    const options = {
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    };

    async function checkUser() {
      try {
        const response = await fetch("/api/accounts/me/", options);

        if (response.status === 401) {
          if (controller.signal.aborted) return;
          saveNavbarHint(null);
          setNavbarHint(null);
          setCurrentUser(null);
          setAuthStatus("guest");
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to verify account.");
        }

        const data = await response.json();
        if (controller.signal.aborted) return;

        let hint = { role: data.role, worker: false, firm: false };
        if (data.role === "customer") {
          const previous = readNavbarHint();
          const [worker, firm] = await Promise.all([
            fetch("/api/workers/status/", options)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null),
            fetch("/api/firms/status/", options)
              .then((r) => (r.ok ? r.json() : null))
              .catch(() => null),
          ]);
          hint = {
            role: data.role,
            worker: worker
              ? !!worker.application
              : previous?.role === "customer" && previous.worker,
            firm: firm ? !!firm.application : previous?.role === "customer" && previous.firm,
          };
        }

        if (controller.signal.aborted) return;
        saveNavbarHint(hint);
        setNavbarHint(hint);
        setCurrentUser(data);
        setAuthStatus("authenticated");
      } catch (error) {
        if (controller.signal.aborted) return;
        // A connection failure is not the same as being logged out.
        setCurrentUser(null);
        setAuthStatus("error");
      }
    }

    checkUser();
    return () => controller.abort();
  }, []);

  // Logout functionality
  async function handleLogout() {
    setLogoutError("");
    try {
      const csrfResponse = await fetch("/api/accounts/csrf/", {
        credentials: "same-origin",
      });

      if (!csrfResponse.ok) {
        throw new Error("Unable to get security token.");
      }

      const { csrfToken } = await csrfResponse.json();

      const response = await fetch("/api/accounts/logout/", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "X-CSRFToken": csrfToken,
        },
      });

      if (response.ok) {
        saveNavbarHint(null);
        setNavbarHint(null);
        setCurrentUser(null);
        setAuthStatus("guest");
        window.location.assign("/");
      } else {
        setLogoutError("Unable to log out. Please try again.");
      }
    } catch (error) {
      setLogoutError("Unable to connect to the server.");
    }
  }

  function openBooking(serviceId) {
    window.location.assign(`/booking?service=${encodeURIComponent(serviceId)}`);
  }

  function handleSearch(event) {
    event.preventDefault();

    if (!normalizeSearch(search)) {
      setSearchNotice("Please enter a service.");
      setShowSuggestions(true);
      return;
    }

    const exact = suggestions.filter((option) => option.score === 0);
    const candidates = exact.length > 0 ? exact : suggestions;
    const ids = [...new Set(candidates.map((option) => option.id))];

    if (ids.length === 1) {
      openBooking(ids[0]);
    } else {
      setSearchNotice(
        ids.length > 1
          ? "Select a matching service below."
          : "No matching service found. Try another search."
      );
      setShowSuggestions(true);
    }
  }

  return (
    <div className="app">
      <header className="navbar">
        <a className="logo" href="/" aria-label="Easy Life home">
          <span className="logo-mark">
            <Wrench size={27} strokeWidth={2.4} />
          </span>
          <span>Easy Life</span>
        </a>

        <nav className="nav-actions" aria-label="Main navigation">
          <a className="services-link" href="/services">
            Services
          </a>

          {navRole ? (
            <>
              {navRole === "admin" ? (
                <button
                  className="nav-button"
                  onClick={() => window.location.assign("/admin-dashboard")}
                >
                  Manage Accounts
                </button>
              ) : navRole === "worker" || navRole === "firm" ? (
                <>
                  <button
                    className="nav-button"
                    onClick={() =>
                      window.location.assign(
                        navRole === "worker" ? "/worker-dashboard" : "/firm-dashboard"
                      )
                    }
                  >
                    My Dashboard
                  </button>
                  <button
                    className="nav-button"
                    onClick={() => window.location.assign("/my-bookings")}
                  >
                    My Bookings
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="nav-button"
                    onClick={() => window.location.assign("/my-bookings")}
                  >
                    My Bookings
                  </button>
                  <button
                    className="nav-button"
                    onClick={() => window.location.assign("/collaborate")}
                  >
                    {applicationFlags.firm ? "Firm Application" : "Collaborate"}
                  </button>
                  <button
                    className="nav-button worker-button"
                    onClick={() => window.location.assign("/become-worker")}
                  >
                    {applicationFlags.worker ? "Worker Application" : "Become a Worker"}
                  </button>
                </>
              )}
              <button
                className="nav-button"
                onClick={handleLogout}
                disabled={authStatus === "checking"}
              >
                Logout
              </button>
              {navRole !== "admin" &&
                (currentUser ? (
                  <Notifications user={currentUser} />
                ) : (
                  <div className="mp-notification">
                    <button
                      className="mp-bell"
                      type="button"
                      disabled
                      aria-label="Checking notifications"
                    >
                      <Bell size={20} />
                    </button>
                  </div>
                ))}
            </>
          ) : authStatus === "checking" ? (
            <span className="services-link" role="status">
              Checking account...
            </span>
          ) : authStatus === "error" ? (
            <span className="services-link" role="status">
              Unable to verify account. Please refresh.
            </span>
          ) : (
            <>
              <button className="nav-button" onClick={() => window.location.assign("/login")}>
                Login
              </button>
              <button className="nav-button" onClick={() => window.location.assign("/signup")}>
                Sign Up
              </button>
              <button
                className="nav-button"
                onClick={() => window.location.assign("/collaborate")}
              >
                Collaborate
              </button>
              <button
                className="nav-button worker-button"
                onClick={() => window.location.assign("/become-worker")}
              >
                Become a Worker
              </button>
            </>
          )}
        </nav>
      </header>

      <SiteErrorNotice message={logoutError} onDismiss={() => setLogoutError("")} />

      {window.location.pathname.replace(/\/$/, "") === "/terms" ? (
        <TermsOfService />
      ) : window.location.pathname.replace(/\/$/, "") === "/privacy" ? (
        <PrivacyPolicy />
      ) : window.location.pathname === "/admin-dashboard" ? (
        <Admin />
      ) : window.location.pathname.replace(/\/$/, "") === "/worker-dashboard" ? (
        <ProviderDashboard kind="worker" />
      ) : window.location.pathname.replace(/\/$/, "") === "/firm-dashboard" ? (
        <ProviderDashboard kind="firm" />
      ) : window.location.pathname.replace(/\/$/, "") === "/my-bookings" ? (
        <CustomerBookings />
      ) : ["/login", "/signup"].includes(window.location.pathname) ? (
        <Auth />
      ) : window.location.pathname === "/services" ? (
        <Services />
      ) : window.location.pathname === "/booking" ? (
        <BookingPlaceholder />
      ) : window.location.pathname.replace(/\/$/, "") === "/collaborate" ? (
        <Collaborate />
      ) : window.location.pathname.replace(/\/$/, "") === "/become-worker" ? (
        <Worker />
      ) : (
        <main className="hero">
          <div className="decor decor-left" aria-hidden="true" />
          <div className="decor decor-right" aria-hidden="true" />
          <div className="decor decor-ring" aria-hidden="true" />
          <div className="decor decor-lines" aria-hidden="true" />

          <section
            className="hero-content"
            style={{ zIndex: 3 }}
            aria-label="Find home services"
          >
            <h1 className="hero-title">Book Now to Make Your Life Easier</h1>

            <p className="hero-subtitle">
              Find trusted professionals for all your home maintenance needs.
            </p>

            <div
              className="home-search-wrapper"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setShowSuggestions(false);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.currentTarget.querySelector("input")?.focus();
                  setShowSuggestions(false);
                  setSearchNotice("");
                }
              }}
            >
              <style>{`
                .home-search-wrapper {
                  position: relative;
                  width: min(790px, 88vw);
                  margin: 0 auto;
                }
                .home-search-wrapper .search-bar { width: 100%; }
                .home-search-wrapper .search-suggestions {
                  position: absolute;
                  top: calc(100% + 8px);
                  left: 0;
                  width: 100%;
                  background: #fff;
                  border: 1px solid #b9e5ff;
                  border-radius: 14px;
                  box-shadow: 0 8px 24px rgba(22, 139, 208, .15);
                  max-height: 300px;
                  overflow-y: auto;
                  z-index: 20;
                  text-align: left;
                }
                .home-search-wrapper .search-suggestion {
                  width: 100%;
                  display: flex;
                  align-items: center;
                  gap: 12px;
                  text-align: left;
                  padding: 13px 24px;
                  border: 0;
                  border-bottom: 1px solid #eaf0f5;
                  background: #fff;
                  color: #183b56;
                  font-size: 14px;
                  cursor: pointer;
                }
                .home-search-wrapper .search-suggestion:last-child { border-bottom: 0; }
                .home-search-wrapper .search-suggestion:hover,
                .home-search-wrapper .search-suggestion:focus-visible {
                  background: #eaf6ff;
                  color: #168bd0;
                }
                .home-search-wrapper .search-suggestion small {
                  display: block;
                  margin-top: 3px;
                  color: #718096;
                  font-size: 11px;
                }
                .home-search-wrapper .search-notice {
                  padding: 14px 24px;
                  font-size: 14px;
                  color: #52697c;
                }
                @media (max-width: 650px) {
                  .home-search-wrapper { width: 100%; }
                }
              `}</style>

              <form className="search-bar" onSubmit={handleSearch}>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setSearchNotice("");
                    setShowSuggestions(true);
                  }}
                  onFocus={() => setShowSuggestions(true)}
                  placeholder="What do you need help with?"
                  aria-label="Search services"
                  autoComplete="off"
                />
                <button type="submit" aria-label="Search services">
                  <Search size={28} />
                </button>
              </form>

              {showSuggestions && (normalizeSearch(search) || searchNotice) && (
                <div className="search-suggestions" aria-label="Matching services">
                  {searchNotice && (
                    <p className="search-notice" role="status">
                      {searchNotice}
                    </p>
                  )}

                  {suggestions.map((service) => (
                    <button
                      key={`${service.id}-${service.name}`}
                      type="button"
                      className="search-suggestion"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => openBooking(service.id)}
                    >
                      <Search size={17} aria-hidden="true" />
                      <span>
                        {service.name}
                        {service.name !== service.category && (
                          <small>{service.category}</small>
                        )}
                      </span>
                    </button>
                  ))}

                  {!searchNotice && suggestions.length === 0 && (
                    <p className="search-notice" role="status">
                      No matching service found.
                    </p>
                  )}
                </div>
              )}
            </div>

            <p className="helper-text">Find trusted help for the jobs around your home.</p>
          </section>

          <section className="services" id="services" aria-label="Our services">
            {services.map(({ name, icon: Icon, description }) => (
              <button
                type="button"
                key={name}
                className={`service-card ${activeService === name ? "active" : ""}`}
                onClick={() => {
                  setActiveService(name);
                  setSearch(name);
                  setSearchNotice("");
                  setShowSuggestions(true);
                }}
                aria-pressed={activeService === name}
              >
                <span className="service-icon">
                  <Icon size={39} strokeWidth={1.8} />
                </span>

                <span className="service-name">{name}</span>

                <span className="service-description">{description}</span>
              </button>
            ))}
          </section>

          <section className="worker-profiles" aria-label="Meet our workers">
            <article className="worker-profile">
              <h2>Meet Ahmed</h2>

              <img
                className="worker-photo worker-photo-ahmed"
                src={new URL("./assets/electrician.jpg", import.meta.url).href}
                alt="Stock photo of an electrician at work"
                loading="lazy"
              />

              <h3>Electrician</h3>

              <p>
                Ahmed is ready to help you with electrical installations, repairs and
                maintenance.
              </p>
            </article>

            <article className="worker-profile">
              <h2>Meet Khalid</h2>

              <img
                className="worker-photo worker-photo-khalid"
                src={new URL("./assets/carpenter.jpg", import.meta.url).href}
                alt="Stock photo of a carpenter in his workshop"
                loading="lazy"
              />

              <h3>Carpenter</h3>

              <p>
                Khalid is ready to assist you with furniture assembly, woodwork and home
                repairs.
              </p>
            </article>

            <p className="worker-profile-note">Illustrative worker profiles · Stock photos</p>
          </section>

          <section className="how-it-works" aria-labelledby="how-it-works-title">
            <h2 id="how-it-works-title">How It Works</h2>

            <ol className="how-steps">
              {[
                {
                  title: "Find a Service",
                  description: "Choose the service you need.",
                },
                {
                  title: "Choose a Worker",
                  description: "Select your preferred maintenance worker.",
                },
                {
                  title: "Book a Service",
                  description: "Choose a suitable date and time.",
                },
                {
                  title: "Get the Job Done",
                  description: "Your worker completes the requested task.",
                },
              ].map((step, index) => (
                <li className="how-step" key={step.title}>
                  <span className="how-step-number" aria-hidden="true">
                    {index + 1}
                  </span>

                  <div className="how-step-card">
                    <h3>{step.title}</h3>
                    <p>{step.description}</p>
                  </div>

                  {index < 3 && <span className="how-step-arrow" aria-hidden="true" />}
                </li>
              ))}
            </ol>
          </section>

          <CoverageMap />
        </main>
      )}

      <footer className="site-footer">
        <div className="footer-content">
          <div className="footer-section">
            <h3>Follow Us</h3>

            <div className="social-icons">
              <a href="https://x.com/" aria-label="X">
                <SiX />
              </a>

              <a href="https://www.instagram.com/" aria-label="Instagram">
                <SiInstagram />
              </a>

              <a href="https://www.tiktok.com/" aria-label="TikTok">
                <SiTiktok />
              </a>

              <a href="https://www.facebook.com/" aria-label="Facebook">
                <SiFacebook />
              </a>
            </div>
          </div>

          <div className="footer-section">
            <h3>Company</h3>

            <div className="footer-links">
              <a href="/services">Services</a>
              <a href="/collaborate">Collaborate With Us</a>
            </div>
          </div>

          <div className="footer-section">
            <h3>Legal</h3>

            <div className="footer-links">
              <a href="/terms">Terms</a>
              <a href="/privacy">Privacy</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
