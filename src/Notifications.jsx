import React, { useEffect, useState, useRef } from "react";
import { Bell } from "lucide-react";
import { api, displayDate } from "./marketplaceApi";
import "./Marketplace.css";
export default function Notifications({ user }) {
  const [isOpen, setIsOpen] = useState(false);
  const [notificationData, setNotificationData] = useState({ unread: 0, notifications: [] });
  const [error, setError] = useState("");
  const panelRef = useRef(null);

  async function loadNotifications() {
    try {
      setNotificationData(await api("/api/marketplace/notifications/"));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  // Refresh notifications every 30 seconds while this account is signed in.
  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 30000);
    return () => clearInterval(timer);
  }, [user.id]);
  // Clicking outside the panel or pressing Escape closes it.
  useEffect(() => {
    function close(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) setIsOpen(false);
    }
    function esc(e) {
      if (e.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("click", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", esc);
    };
  }, []);
  async function markAllRead() {
    try {
      await api("/api/marketplace/notifications/read/", {});
      await loadNotifications();
    } catch (e) {
      setError(e.message);
    }
  }
  const bookingsUrl =
    user.role === "worker"
      ? "/worker-dashboard?tab=bookings"
      : user.role === "firm"
        ? "/firm-dashboard?tab=bookings"
        : "/my-bookings";
  return (
    <div className="mp-notification" ref={panelRef}>
      <button
        className="mp-bell"
        aria-label={`Notifications, ${notificationData.unread} unread`}
        aria-expanded={isOpen}
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) loadNotifications();
        }}
        type="button"
      >
        <Bell size={20} />
        {notificationData.unread > 0 && (
          <span>{notificationData.unread > 99 ? "99+" : notificationData.unread}</span>
        )}
      </button>
      {isOpen && (
        <div className="mp-notification-panel">
          <div className="mp-section-head">
            <h3>Notifications</h3>
            <button type="button" className="mp-text-button" onClick={markAllRead}>
              Mark all read
            </button>
          </div>
          {error ? (
            <p role="alert">{error}</p>
          ) : notificationData.notifications.length ? (
            notificationData.notifications.map((n) => (
              <a
                key={n.id}
                href={n.perspective === "customer" ? "/my-bookings" : bookingsUrl}
                className={`mp-notification-item ${n.is_read ? "" : "unread"}`}
              >
                <strong>{n.title}</strong>
                <p>{n.message}</p>
                <small>{displayDate(n.created_at)}</small>
              </a>
            ))
          ) : (
            <p className="mp-empty">No notifications yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
