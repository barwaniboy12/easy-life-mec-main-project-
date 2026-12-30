import AdminBookings from "./AdminBookings.jsx";
import { confirmInPage, SiteErrorNotice } from "./SiteDialogs.jsx";
import WorkerApplications from "./WorkerApplications.jsx";
import FirmApplications from "./FirmApplications.jsx";
import React, { useState, useEffect } from "react";
import "./Admin.css";

function Admin() {
  const [accountActionError, setAccountActionError] = React.useState("");
  const [editAccountError, setEditAccountError] = React.useState("");
  const [accounts, setAccounts] = useState([]);
  const [activeFilter, setActiveFilter] = useState("All Accounts");
  const [currentPage, setCurrentPage] = useState(1);
  const [editingAccount, setEditingAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const accountsPerPage = 4;

  function formatAccount(account) {
    return {
      id: account.id,
      name: account.full_name,
      email: account.email,
      role:
        account.role === "customer"
          ? "Customer"
          : account.role === "worker"
            ? "Worker"
            : "Firm",
    };
  }

  // Retrieve accounts from PostgreSQL
  useEffect(() => {
    async function loadAccounts() {
      try {
        const response = await fetch("/api/accounts/admin/accounts/", {
          credentials: "same-origin",
          cache: "no-store",
        });

        if (response.status === 401 || response.status === 403) {
          setError("Access denied. Administrator login is required.");
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to retrieve accounts.");
        }

        const data = await response.json();

        setAccounts(data.accounts.filter((account) => account.is_active).map(formatAccount));
      } catch (error) {
        setError(error.message);
      } finally {
        setLoading(false);
      }
    }

    loadAccounts();
  }, []);

  const filteredAccounts =
    activeFilter === "All Accounts"
      ? accounts
      : accounts.filter((account) => account.role === activeFilter);

  const totalPages = Math.max(1, Math.ceil(filteredAccounts.length / accountsPerPage));

  const page = Math.min(currentPage, totalPages);
  const startIndex = (page - 1) * accountsPerPage;

  const displayedAccounts = filteredAccounts.slice(startIndex, startIndex + accountsPerPage);

  function changeFilter(filter) {
    setActiveFilter(filter);
    setCurrentPage(1);
  }

  // Send authenticated account changes to Django
  async function updateAccount(id, method, body) {
    const csrfResponse = await fetch("/api/accounts/csrf/", {
      credentials: "same-origin",
    });

    if (!csrfResponse.ok) {
      throw new Error("Unable to retrieve security token.");
    }

    const { csrfToken } = await csrfResponse.json();

    const response = await fetch(`/api/accounts/admin/accounts/${id}/`, {
      method: method,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": csrfToken,
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to update account.");
    }

    return data;
  }

  // Deactivate account
  async function deleteAccount(id) {
    setAccountActionError("");
    if (!(await confirmInPage("Are you sure you want to deactivate this account?"))) {
      return;
    }

    setSaving(true);

    try {
      await updateAccount(id, "DELETE");

      setAccounts((previous) => previous.filter((account) => account.id !== id));
    } catch (error) {
      setAccountActionError(error.message || "Unable to deactivate account.");
    } finally {
      setSaving(false);
    }
  }

  // Save edited account details
  async function saveAccount(event) {
    setEditAccountError("");
    event.preventDefault();
    setSaving(true);

    try {
      const data = await updateAccount(editingAccount.id, "PATCH", {
        full_name: editingAccount.name,
        email: editingAccount.email,
      });

      setAccounts((previous) =>
        previous.map((account) =>
          account.id === editingAccount.id ? formatAccount(data.account) : account
        )
      );

      setEditingAccount(null);
    } catch (error) {
      setEditAccountError(error.message || "Unable to save account.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="admin-container">
      <div className="decor decor-left" aria-hidden="true" />
      <div className="decor decor-right" aria-hidden="true" />
      <div className="decor decor-ring" aria-hidden="true" />
      <div className="decor decor-lines" aria-hidden="true" />

      <div className="admin-content">
        <div className="admin-heading">
          <h1>Manage Accounts</h1>
          <p>Manage registered customers, workers and maintenance firms.</p>
        </div>

        <SiteErrorNotice
          message={accountActionError}
          onDismiss={() => setAccountActionError("")}
        />

        {loading ? (
          <section className="accounts-card">
            <div className="empty-message">Loading accounts...</div>
          </section>
        ) : error ? (
          <section className="accounts-card">
            <div className="empty-message">{error}</div>
          </section>
        ) : (
          <>
            <div className="filter-buttons">
              {["All Accounts", "Customer", "Worker", "Firm"].map((filter) => (
                <button
                  key={filter}
                  className={`filter-button ${activeFilter === filter ? "active-filter" : ""}`}
                  onClick={() => changeFilter(filter)}
                  type="button"
                >
                  {filter === "Customer"
                    ? "Customers"
                    : filter === "Worker"
                      ? "Workers"
                      : filter === "Firm"
                        ? "Firms"
                        : filter}
                </button>
              ))}
            </div>

            <section className="accounts-card">
              <div className="accounts-header">
                <h2>Registered Accounts</h2>
                <span>{filteredAccounts.length} Accounts</span>
              </div>

              {displayedAccounts.length > 0 ? (
                displayedAccounts.map((account) => (
                  <div className="account-row" key={account.id}>
                    <div className="account-avatar">
                      {account.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="account-details">
                      <h3>{account.name}</h3>
                      <p>{account.email}</p>
                      <span>
                        {account.role === "Firm" ? "Maintenance Firm" : account.role}
                      </span>
                    </div>

                    <div className="account-actions">
                      <button
                        className="edit-button"
                        onClick={() => setEditingAccount({ ...account })}
                        disabled={saving}
                        type="button"
                      >
                        Edit
                      </button>

                      <button
                        className="delete-button"
                        onClick={() => deleteAccount(account.id)}
                        disabled={saving}
                        type="button"
                      >
                        Deactivate
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="empty-message">No accounts found in this category.</div>
              )}

              <div className="pagination">
                <p>
                  Showing {filteredAccounts.length === 0 ? 0 : startIndex + 1}
                  {" - "}
                  {Math.min(startIndex + accountsPerPage, filteredAccounts.length)}
                  {" of "}
                  {filteredAccounts.length} accounts
                </p>

                <div className="pagination-buttons">
                  <button
                    onClick={() => setCurrentPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                    type="button"
                  >
                    Previous
                  </button>

                  <span>
                    {page} / {totalPages}
                  </span>

                  <button
                    onClick={() => setCurrentPage(Math.min(totalPages, page + 1))}
                    disabled={page === totalPages}
                    type="button"
                  >
                    Next
                  </button>
                </div>
              </div>
            </section>
          </>
        )}

        <FirmApplications />
        <WorkerApplications />

        <AdminBookings />
      </div>

      {editingAccount && (
        <div className="modal-overlay" role="presentation">
          <div
            className="edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-title"
          >
            <h2 id="edit-title">Edit Account</h2>
            <p>Update the account information below.</p>

            <form onSubmit={saveAccount}>
              <SiteErrorNotice
                message={editAccountError}
                onDismiss={() => setEditAccountError("")}
              />
              <div className="form-group">
                <label htmlFor="edit-name">Full Name</label>

                <input
                  id="edit-name"
                  type="text"
                  value={editingAccount.name}
                  onChange={(event) =>
                    setEditingAccount({
                      ...editingAccount,
                      name: event.target.value,
                    })
                  }
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="edit-email">Email Address</label>

                <input
                  id="edit-email"
                  type="email"
                  value={editingAccount.email}
                  onChange={(event) =>
                    setEditingAccount({
                      ...editingAccount,
                      email: event.target.value,
                    })
                  }
                  required
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => {
                    setEditAccountError("");
                    setEditingAccount(null);
                  }}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button type="submit" className="save-button" disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

export default Admin;
