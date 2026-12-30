import { confirmInPage } from "./SiteDialogs.jsx";
import React, { useState, useEffect } from "react";
import "./FirmApplications.css";

export default function WorkerApplications() {
  const [applications, setApplications] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadApplications();
  }, []);

  async function loadApplications() {
    try {
      const response = await fetch("/api/workers/admin/applications/", {
        credentials: "same-origin",
      });

      const data = await response.json();

      if (response.ok) {
        setApplications(data.applications);
      } else {
        setMessage(data.message);
      }
    } catch {
      setMessage("Unable to load worker applications.");
    } finally {
      setLoading(false);
    }
  }

  async function reviewApplication(application, status) {
    const action = status === "verified" ? "approve" : "reject";

    if (!(await confirmInPage(`Are you sure you want to ${action} this application?`))) {
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const csrfResponse = await fetch("/api/accounts/csrf/", {
        credentials: "same-origin",
      });

      if (!csrfResponse.ok) {
        throw new Error("Security token unavailable.");
      }

      const { csrfToken } = await csrfResponse.json();

      const response = await fetch(
        `/api/workers/admin/applications/${application.id}/review/`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": csrfToken,
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (response.ok) {
        setApplications((previous) =>
          previous.map((item) =>
            item.id === application.id
              ? {
                  ...item,
                  verification_status: data.verification_status,
                }
              : item
          )
        );

        setMessage(data.message);
      } else {
        setMessage(data.message);
      }
    } catch {
      setMessage("Unable to review the worker application.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="accounts-card" style={{ marginTop: "30px" }}>
      <div className="accounts-header">
        <h2>Worker Applications</h2>
      </div>

      {message && (
        <p className="empty-message" role="status">
          {message}
        </p>
      )}

      {loading ? (
        <p className="empty-message">Loading worker applications...</p>
      ) : applications.length === 0 ? (
        <p className="empty-message">No worker applications available.</p>
      ) : (
        applications.map((application) => (
          <article key={application.id} className="firm-application">
            <div className="account-row">
              <div className="account-avatar">
                {application.full_name.charAt(0).toUpperCase()}
              </div>

              <div className="account-details">
                <h3>{application.full_name}</h3>
                <p>{application.email}</p>

                <span>
                  Status:{" "}
                  {application.verification_status === "verified"
                    ? "Approved"
                    : application.verification_status === "rejected"
                      ? "Rejected"
                      : "Pending"}
                </span>
              </div>
            </div>

            <details className="firm-application-details">
              <summary>View Application</summary>

              <div className="firm-information">
                <p>
                  <strong>Phone:</strong> {application.phone}
                </p>

                <p>
                  <strong>Location:</strong> {application.location}
                </p>

                <p>
                  <strong>Services:</strong> {application.services}
                </p>

                <p>
                  <strong>Experience:</strong> {application.years_experience} years
                </p>

                <p>
                  <strong>Description:</strong> {application.description}
                </p>
              </div>

              <div className="firm-document-links">
                {application.has_id_card && (
                  <a
                    className="edit-button"
                    href={`/api/workers/admin/applications/${application.id}/id-card/`}
                  >
                    Download ID Card
                  </a>
                )}

                {application.documents.map((document, index) => (
                  <a
                    key={document.id}
                    className="edit-button"
                    href={`/api/workers/admin/applications/${application.id}/documents/${document.id}/`}
                  >
                    Supporting Document {index + 1}
                  </a>
                ))}
              </div>

              {application.verification_status === "pending" && (
                <div className="firm-review-actions" style={{ paddingTop: "20px" }}>
                  <button
                    type="button"
                    className="save-button"
                    disabled={busy}
                    onClick={() => reviewApplication(application, "verified")}
                  >
                    Approve
                  </button>

                  <button
                    type="button"
                    className="delete-button"
                    disabled={busy}
                    onClick={() => reviewApplication(application, "rejected")}
                  >
                    Reject
                  </button>
                </div>
              )}
            </details>
          </article>
        ))
      )}
    </section>
  );
}
