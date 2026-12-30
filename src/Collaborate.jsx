import {
  OMANI_PHONE_PATTERN,
  OMANI_PHONE_ERROR,
  OMANI_PHONE_PLACEHOLDER,
} from "./phoneValidation.js";
import React, { useState, useEffect } from "react";
import "./Collaborate.css";

export default function Collaborate() {
  const [message, setMessage] = useState("");
  const [application, setApplication] = useState(null);
  const [account, setAccount] = useState(null);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [statusError, setStatusError] = useState("");

  useEffect(() => {
    async function checkApplication() {
      try {
        const accountResponse = await fetch("/api/accounts/me/", {
          credentials: "same-origin",
          cache: "no-store",
        });

        if (accountResponse.status === 401) {
          setAccount(null);
          return;
        }

        if (!accountResponse.ok) {
          throw new Error("Unable to verify your account.");
        }

        setAccount(await accountResponse.json());

        const response = await fetch("/api/firms/status/", {
          credentials: "same-origin",
          cache: "no-store",
        });

        if (response.status === 401) {
          setAccount(null);
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to check application status.");
        }

        const data = await response.json();
        setApplication(data.application);
      } catch {
        setStatusError("Unable to check your application status.");
      } finally {
        setCheckingStatus(false);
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

    const requiredDocument = formData.get("crCertificate");
    const extraDocuments = formData.getAll("licences").filter((file) => file.name);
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

    try {
      const csrfResponse = await fetch("/api/accounts/csrf/", {
        credentials: "same-origin",
      });

      if (!csrfResponse.ok) {
        throw new Error("Could not get security token.");
      }

      const { csrfToken } = await csrfResponse.json();

      const response = await fetch("/api/firms/apply/", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "X-CSRFToken": csrfToken,
        },
        body: formData,
      });

      if (!response.headers.get("content-type")?.includes("application/json")) {
        setMessage("The server could not process the application.");
        return;
      }

      const data = await response.json();

      if (response.ok) {
        setMessage(data.message);

        form.reset();

        setApplication({
          company_name: formData.get("companyName"),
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
    } catch (error) {
      setMessage("Unable to connect to the server.");
    }
  }

  return (
    <main className="hero collaborate-page">
      <div className="decor decor-left" aria-hidden="true" />
      <div className="decor decor-right" aria-hidden="true" />
      <div className="decor decor-ring" aria-hidden="true" />
      <div className="decor decor-lines" aria-hidden="true" />

      <section className="collaborate-container" aria-labelledby="collaborate-title">
        <h1 id="collaborate-title">Collaborate With Us</h1>

        <p className="collaborate-subtitle">
          Join Easy Life and connect your maintenance company with more customers.
        </p>

        <div className="collaborate-card">
          <h2>{application ? "Application Status" : "Company Registration"}</h2>

          {checkingStatus ? (
            <p>Checking your application status...</p>
          ) : statusError ? (
            <p role="alert">{statusError}</p>
          ) : !account ? (
            <p>
              Please <a href="/login">log in</a> to apply as a maintenance firm.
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
              <h3>{application.company_name}</h3>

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
                  ? "Congratulations! Your company application has been approved."
                  : application.verification_status === "rejected"
                    ? "Unfortunately, your application has been rejected."
                    : "Your application is currently being reviewed by our administration team."}
              </p>
            </div>
          ) : account.role !== "customer" ? (
            <p>Only customer accounts can submit new firm applications.</p>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="collaborate-field">
                <label htmlFor="company-name">Company Name</label>
                <input
                  id="company-name"
                  name="companyName"
                  pattern={".*\\p{L}.*"}
                  title="Enter a company name containing at least one letter."
                  maxLength={150}
                  type="text"
                  placeholder="Enter your company name"
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="company-email">Email Address</label>
                <input
                  id="company-email"
                  name="email"
                  maxLength={254}
                  type="email"
                  placeholder="Enter company email"
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="contact-number">Contact Number</label>
                <input
                  id="contact-number"
                  name="phone"
                  maxLength={12}
                  pattern={OMANI_PHONE_PATTERN}
                  title={OMANI_PHONE_ERROR}
                  type="tel"
                  autoComplete="tel"
                  placeholder={OMANI_PHONE_PLACEHOLDER}
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="cr-number">Commercial Registration (CR) Number</label>
                <input
                  id="cr-number"
                  name="crNumber"
                  pattern="[0-9]+"
                  title="Enter a CR number using digits only."
                  maxLength={50}
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter your CR number"
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="company-location">Company Location</label>
                <input
                  id="company-location"
                  name="location"
                  pattern={".*\\p{L}.*"}
                  title="Enter a location containing at least one letter."
                  maxLength={255}
                  type="text"
                  placeholder="Enter company location"
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="services-provided">Services Provided</label>
                <textarea
                  id="services-provided"
                  name="services"
                  maxLength={3000}
                  rows="3"
                  placeholder="Enter the services your company provides..."
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="company-description">About Your Company</label>
                <textarea
                  id="company-description"
                  name="description"
                  maxLength={5000}
                  rows="4"
                  placeholder="Briefly describe your company..."
                  required
                />
              </div>

              <h3 className="documents-heading">Supporting Documents</h3>

              <div className="collaborate-field">
                <label htmlFor="cr-certificate">Commercial Registration Certificate</label>
                <input
                  id="cr-certificate"
                  name="crCertificate"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  required
                />
              </div>

              <div className="collaborate-field">
                <label htmlFor="licences">Relevant Licences and Certificates</label>
                <input
                  id="licences"
                  name="licences"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  multiple
                />
              </div>

              <button className="collaborate-submit" type="submit">
                Submit Application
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
