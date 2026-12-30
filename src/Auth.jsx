import {
  OMANI_PHONE_PATTERN,
  OMANI_PHONE_ERROR,
  OMANI_PHONE_PLACEHOLDER,
  normalizeOmaniPhone,
} from "./phoneValidation.js";
import React, { useState } from "react";
import "./Auth.css";

function Auth() {
  const [isSignUp, setIsSignUp] = useState(window.location.pathname === "/signup");

  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");

  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  function handleChange(e) {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");

    if (isSignUp) {
      if (!normalizeOmaniPhone(formData.phone)) {
        setMessage(OMANI_PHONE_ERROR);
        return;
      }

      if (formData.password !== formData.confirmPassword) {
        setMessage("Passwords do not match.");
        return;
      }

      try {
        const response = await fetch("/api/accounts/register/", {
          method: "POST",
          credentials: "omit",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            full_name: formData.fullName,
            phone: normalizeOmaniPhone(formData.phone),
            email: formData.email,
            password: formData.password,
            confirm_password: formData.confirmPassword,
          }),
        });

        const data = await response.json();

        if (response.ok) {
          setMessage(data.message);
          setFormData({
            fullName: "",
            phone: "",
            email: "",
            password: "",
            confirmPassword: "",
          });
        } else {
          setMessage(Object.values(data).flat().join(" "));
        }
      } catch (error) {
        setMessage("Unable to connect to the server.");
      }
    } else {
      try {
        const csrfResponse = await fetch("/api/accounts/csrf/", {
          credentials: "same-origin",
        });

        if (!csrfResponse.ok) {
          throw new Error("Could not get security token.");
        }

        const { csrfToken } = await csrfResponse.json();

        const response = await fetch("/api/accounts/login/", {
          method: "POST",
          credentials: "same-origin",
          headers: {
            "Content-Type": "application/json",
            "X-CSRFToken": csrfToken,
          },
          body: JSON.stringify({
            email: formData.email,
            password: formData.password,
          }),
        });

        if (response.status === 403) {
          setMessage("Security validation failed. Please try again.");
          return;
        }

        const data = await response.json();

        if (response.ok) {
          const next = new URLSearchParams(window.location.search).get("next") || "";
          const safeNext = /^\/booking\?service=[a-z-]+$/.test(next) ? next : null;

          if (data.role === "admin") {
            window.location.assign("/admin-dashboard");
          } else if (safeNext && ["customer", "worker", "firm"].includes(data.role)) {
            window.location.assign(safeNext);
          } else if (data.role === "worker" || data.role === "firm") {
            window.location.assign(
              data.role === "worker" ? "/worker-dashboard" : "/firm-dashboard"
            );
          } else {
            window.location.assign("/");
          }
        } else {
          setMessage(data.message);
        }
      } catch (error) {
        setMessage("Unable to connect to the server.");
      }
    }
  }

  function switchMode(signUp) {
    setIsSignUp(signUp);
    setMessage("");
    setShowPassword(false);

    setFormData({
      fullName: "",
      phone: "",
      email: "",
      password: "",
      confirmPassword: "",
    });
  }

  return (
    <main className="auth-container">
      <div className="decor decor-left" aria-hidden="true" />
      <div className="decor decor-right" aria-hidden="true" />
      <div className="decor decor-ring" aria-hidden="true" />
      <div className="decor decor-lines" aria-hidden="true" />

      <div className="auth-card">
        <h1>{isSignUp ? "Create Your Account" : "Welcome Back!"}</h1>

        <p className="subtitle">
          {isSignUp
            ? "Join Easy Life and find the help you need."
            : "Log in to continue to Easy Life."}
        </p>

        <form onSubmit={handleSubmit}>
          {isSignUp && (
            <div className="form-group">
              <label htmlFor="fullName">Full Name</label>

              <input
                id="fullName"
                type="text"
                name="fullName"
                pattern={"[\\p{L}\\p{M} '\\-’]*\\p{L}[\\p{L}\\p{M} '\\-’]*"}
                title="Enter a full name using letters, spaces, hyphens or apostrophes."
                maxLength={100}
                placeholder="Enter your full name"
                value={formData.fullName}
                onChange={handleChange}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email Address</label>

            <input
              id="email"
              type="email"
              name="email"
              maxLength={isSignUp ? 254 : undefined}
              placeholder="Enter your email address"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          {isSignUp && (
            <div className="form-group">
              <label htmlFor="phone">Phone Number</label>
              <input
                id="phone"
                type="tel"
                name="phone"
                autoComplete="tel"
                maxLength={12}
                pattern={OMANI_PHONE_PATTERN}
                title={OMANI_PHONE_ERROR}
                placeholder={OMANI_PHONE_PLACEHOLDER}
                value={formData.phone}
                onChange={handleChange}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="password">Password</label>

            <input
              id="password"
              type={showPassword ? "text" : "password"}
              name="password"
              maxLength={isSignUp ? 128 : undefined}
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              minLength="8"
              required
            />
          </div>

          {isSignUp && (
            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm Password</label>

              <input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                name="confirmPassword"
                maxLength={128}
                placeholder="Confirm your password"
                value={formData.confirmPassword}
                onChange={handleChange}
                minLength="8"
                required
              />
            </div>
          )}

          <label className="show-password">
            <input
              type="checkbox"
              checked={showPassword}
              onChange={(e) => setShowPassword(e.target.checked)}
            />
            Show password
          </label>

          <button type="submit" className="submit-button">
            {isSignUp ? "Create Account" : "Log In"}
          </button>
        </form>

        {message && <p className="form-message">{message}</p>}

        <p className="switch-text">
          {isSignUp ? "Already have an account?" : "Don't have an account?"}

          <button className="switch-button" onClick={() => switchMode(!isSignUp)}>
            {isSignUp ? "Log In" : "Sign Up"}
          </button>
        </p>

        <p className="security-note">Your information is kept safe and secure.</p>
      </div>
    </main>
  );
}

export default Auth;
