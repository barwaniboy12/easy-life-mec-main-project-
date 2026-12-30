import { confirmInPage } from "./SiteDialogs.jsx";
import "./FirmApplications.css";
import React, { useEffect, useState } from "react";

export default function FirmApplications({ onReviewed }) {
  const [applications, setApplications] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadApplications();
  }, []);

  async function loadApplications() {
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/firms/admin/applications/", {
        credentials: "same-origin",
      });

      const data = await response.json();

      if (response.ok) {
        setApplications(data.applications);
      } else {
        setMessage(data.message);
      }
    } catch {
      setMessage("Unable to load applications.");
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
        throw new Error("Could not get security token.");
      }

      const { csrfToken } = await csrfResponse.json();

      const response = await fetch(`/api/firms/admin/applications/${application.id}/review/`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrfToken,
        },
        body: JSON.stringify({ status }),
      });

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

        if (onReviewed) {
          onReviewed(application.applicant_id, status);
        }
      } else {
        setMessage(data.message);
      }
    } catch {
      setMessage("Unable to review the application.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="accounts-card" style={{ marginTop: "30px" }}>
      <div className="accounts-header">
        <h2>Firm Applications</h2>
      </div>

      {message && (
        <p className="empty-message" role="status">
          {message}
        </p>
      )}

      {loading ? (
        <p className="empty-message">Loading applications...</p>
      ) : applications.length === 0 ? (
        <p className="empty-message">No applications available.</p>
      ) : (
        applications.map((application) => (
          <article key={application.id} className="firm-application">
            <div className="account-row">
              <div className="account-avatar">
                {application.company_name.charAt(0).toUpperCase()}
              </div>

              <div className="account-details">
                <h3>{application.company_name}</h3>
                <p>{application.email}</p>

                <span>
                  Status:{" "}
                  {application.verification_status === "verified"
                    ? "Approved"
                    : application.verification_status === "pending"
                      ? "Pending"
                      : "Rejected"}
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
                  <strong>CR Number:</strong> {application.cr_number}
                </p>
                <p>
                  <strong>Location:</strong> {application.location}
                </p>
                <p>
                  <strong>Services:</strong> {application.services}
                </p>
                <p>
                  <strong>Description:</strong> {application.description}
                </p>
              </div>

              <div className="firm-document-links">
                {application.has_cr_certificate && (
                  <a
                    className="edit-button"
                    href={`/api/firms/admin/applications/${application.id}/certificate/`}
                  >
                    Download CR Certificate
                  </a>
                )}

                {application.documents.map((document, index) => (
                  <a
                    key={document.id}
                    className="edit-button"
                    href={`/api/firms/admin/applications/${application.id}/documents/${document.id}/`}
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
