import React from "react";
import { Building2, UserRound, MapPin, Star } from "lucide-react";
import { SERVICE_NAMES, money } from "./marketplaceApi";
import "./Marketplace.css";

export default function ProviderMatches({ profiles, kind, onSelect, busy, onEdit }) {
  return (
    <section className="mp-match" aria-label="Available providers">
      <div className="mp-section-head">
        <div>
          <h2>{kind === "firm" ? "Available Maintenance Firms" : "Available Workers"}</h2>
          <p>Choose an approved provider to send your task details to.</p>
        </div>
        <button type="button" className="mp-secondary" onClick={onEdit} disabled={busy}>
          Edit task details
        </button>
      </div>
      {profiles.length === 0 ? (
        <div className="mp-panel mp-empty">
          No approved, published profiles offer this service yet. Try a different service or
          check again later.
        </div>
      ) : (
        <div className="mp-match-grid">
          {profiles.map((profile) => {
            const portrait = profile.photos.find((p) => p.kind === "portrait");
            return (
              <article className="mp-panel mp-provider-card" key={profile.id}>
                <div className="mp-provider-top">
                  {portrait ? (
                    <img src={portrait.url} alt={profile.name} className="mp-avatar" />
                  ) : (
                    <div className="mp-avatar">
                      {profile.kind === "firm" ? (
                        <Building2 size={32} />
                      ) : (
                        <UserRound size={32} />
                      )}
                    </div>
                  )}
                  <div>
                    <h3>{profile.name}</h3>
                    <span className="mp-verified">
                      Verified {profile.kind === "firm" ? "firm" : "worker"}
                    </span>
                    <p className="mp-muted">
                      <MapPin size={14} /> {profile.location}
                    </p>
                  </div>
                </div>
                <p className="mp-body-text">{profile.description}</p>
                <p className="mp-muted">
                  {profile.years_experience} years of experience ·{" "}
                  {profile.rating != null ? (
                    <>
                      <Star size={14} /> {profile.rating}/5 ({profile.review_count})
                    </>
                  ) : (
                    "No reviews yet"
                  )}
                </p>
                <div className="mp-tags">
                  {profile.services.map((s) => (
                    <span key={s}>{SERVICE_NAMES[s] || s}</span>
                  ))}
                </div>
                {profile.available_days.length > 0 && (
                  <p className="mp-muted">Available: {profile.available_days.join(", ")}</p>
                )}
                {profile.availability && <p className="mp-muted">{profile.availability}</p>}
                {profile.photos.some((p) => p.kind === "portfolio") && (
                  <details className="mp-details">
                    <summary>View portfolio</summary>
                    <div className="mp-portfolio">
                      {profile.photos
                        .filter((p) => p.kind === "portfolio")
                        .map((p) => (
                          <img key={p.id} src={p.url} alt="Portfolio work" loading="lazy" />
                        ))}
                    </div>
                  </details>
                )}
                <div className="mp-provider-bottom">
                  <strong>{money(profile.hourly_rate)} / hour</strong>
                  <button
                    type="button"
                    className="mp-primary"
                    disabled={busy}
                    onClick={() => onSelect(profile)}
                  >
                    {busy ? "Please wait..." : "Choose Date & Time"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
