import {
  OMANI_PHONE_PATTERN,
  OMANI_PHONE_ERROR,
  OMANI_PHONE_PLACEHOLDER,
  normalizeOmaniPhone,
} from "./phoneValidation.js";
import React, { useState, useEffect } from "react";
import "./Collaborate.css";

export default function Worker() {
  const [account, setAccount] = useState(null);
  const [application, setApplication] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [statusError, setStatusError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function checkApplication() {
      try {
        const response = await fetch("/api/workers/status/", {
          credentials: "same-origin",
        });

        if (response.status === 401) {
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to check application.");
        }

        const data = await response.json();

        setAccount(data.account);
        setApplication(data.application);
      } catch {
        setStatusError("Unable to check your application status.");
      } finally {
        setLoading(false);
      }
    }

    checkApplication();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");

    const form = event.currentTarget;
    const formData = new FormData(form);

    for (const field of ["services", "description"]) {
      if (!/\p{L}/u.test(String(formData.get(field) || ""))) {
        setMessage("Enter text containing letters in the services and description fields.");
        return;
      }
    }

    const requiredDocument = formData.get("idCard");
    const extraDocuments = formData.getAll("certificates").filter((file) => file.name);
    const documents = [requiredDocument, ...extraDocuments];

    if (extraDocuments.length > 5) {
      setMessage("You can upload a maximum of five additional documents.");
      return;
    }

    if (
      documents.some(
        (file) =>
          !file ||
          !/\.(pdf|jpg|jpeg|png|webp)$/i.test(file.name) ||
          file.size === 0 ||
          file.size > 10 * 1024 * 1024
      )
    ) {
      setMessage(
        "Choose non-empty PDF, JPG, JPEG, PNG or WEBP documents, each no larger than 10 MB."
      );
      return;
    }

    if (documents.reduce((total, file) => total + file.size, 0) > 30 * 1024 * 1024) {
      setMessage("The total document size cannot exceed 30 MB.");
      return;
    }

    setSubmitting(true);

    try {
      const csrfResponse = await fetch("/api/accounts/csrf/", {
        credentials: "same-origin",
      });

      if (!csrfResponse.ok) {
        throw new Error("Security token unavailable.");
      }

      const { csrfToken } = await csrfResponse.json();

      const response = await fetch("/api/workers/apply/", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "X-CSRFToken": csrfToken,
        },
        body: formData,
      });

      if (!response.headers.get("content-type")?.includes("application/json")) {
        setMessage("The server could not process your application.");
        return;
      }

      const data = await response.json();

      if (response.ok) {
        form.reset();

        setApplication({
          verification_status: "pending",
        });
      } else if (data.errors) {
        setMessage(
          Object.values(data.errors)
            .flat()
            .map((error) => error.message)
            .join(" ")
        );
      } else {
        setMessage(data.message || "Unable to submit application.");
      }
    } catch {
      setMessage("Unable to connect to the server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="hero collaborate-page">
      <div className="decor decor-left" aria-hidden="true" />
      <div className="decor decor-right" aria-hidden="true" />
      <div className="decor decor-ring" aria-hidden="true" />
      <div className="decor decor-lines" aria-hidden="true" />

      <section className="collaborate-container">
        <h1>Become a Worker</h1>

        <p className="collaborate-subtitle">
          Join Easy Life and connect with customers who need your skills.
        </p>

        <div className="collaborate-card">
          <h2>{application ? "Application Status" : "Worker Registration"}</h2>

          {loading ? (
            <p>Loading your information...</p>
          ) : statusError ? (
            <p role="alert">{statusError}</p>
          ) : !account ? (
            <p>
              Please <a href="/login">log in</a> to apply as a worker.
            </p>
          ) : application ? (
            <div
              style={{
                padding: "25px",
                background: "#f7fbff",
                border: "1px solid #d5e3ed",
                borderRadius: "8px",
                lineHeight: "1.8",
                marginTop: "20px",
              }}
            >
              <h3>{account.full_name}</h3>

              <p style={{ marginTop: "15px" }}>
                Application Status:{" "}
                <strong
                  style={{
                    color:
                      application.verification_status === "verified"
                        ? "#16814a"
                        : application.verification_status === "rejected"
                          ? "#dc5555"
                          : "#c58a00",
                  }}
                >
                  {application.verification_status === "verified"
                    ? "Approved"
                    : application.verification_status === "rejected"
                      ? "Rejected"
                      : "Pending"}
                </strong>
              </p>

              <p style={{ marginTop: "15px" }}>
                {application.verification_status === "verified"
                  ? "Congratulations! Your worker application has been approved."
                  : application.verification_status === "rejected"
                    ? "Unfortunately, your application has been rejected."
                    : "Your application is currently being reviewed by our administration team."}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="collaborate-field">
                <label htmlFor="worker-name">Full Name</label>
                <input id="worker-name" type="text" value={account.full_name} readOnly />
              </div>

              <div className="collaborate-field">
                <label htmlFor="worker-email">Email Address</label>
                <input id="worker-email" type="email" value={account.email} readOnly />
              </div>

              <div className="collaborate-field">
                <label htmlFor="worker-phone">Contact Number</label>
                <input
                  id="worker-phone"
                  name="phone"
                  pattern={OMANI_PHONE_PATTERN}
                  title={OMANI_PHONE_ERROR}
                  type="tel"
                  autoComplete="tel"
                  defaultValue={normalizeOmaniPhone(account.phone)}
                  placeholder={OMANI_PHONE_PLACEHOLDER}
                  maxLength={12}
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="worker-location">Location</label>
                <input
                  id="worker-location"
                  name="location"
                  pattern={".*\\p{L}.*"}
                  title="Enter a location containing at least one letter."
                  maxLength={255}
                  type="text"
                  placeholder="Enter your location"
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="worker-services">Services Provided</label>
                <textarea
                  id="worker-services"
                  name="services"
                  maxLength={3000}
                  rows="3"
                  placeholder="Enter the services you provide..."
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="worker-experience">Years of Experience</label>
                <input
                  id="worker-experience"
                  name="yearsExperience"
                  type="number"
                  min="0"
                  max="80"
                  step="1"
                  placeholder="Enter your years of experience"
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="worker-description">About Yourself</label>
                <textarea
                  id="worker-description"
                  name="description"
                  maxLength={5000}
                  rows="4"
                  placeholder="Briefly describe your skills and experience..."
                  required
                />
              </div>

              <h3 className="documents-heading">Supporting Documents</h3>

              <div className="collaborate-field">
                <label htmlFor="worker-id">ID Card</label>
                <input
                  id="worker-id"
                  name="idCard"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="worker-certificates">
                  Relevant Licences and Certificates (Optional)
                </label>
                <input
                  id="worker-certificates"
                  name="certificates"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  multiple
                />
              </div>

              <button className="collaborate-submit" type="submit" disabled={submitting}>
                {submitting ? "Submitting..." : "Submit Application"}
              </button>

              {message && (
                <p className="collaborate-message" role="status">
                  {message}
                </p>
              )}
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
