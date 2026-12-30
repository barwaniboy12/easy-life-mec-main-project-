import React from "react";
import "./SiteDialogs.css";

let confirmationOpen = false;

// This is a styled HTML dialog inside Easy Life, not window.confirm().
export function confirmInPage(message) {
  if (confirmationOpen) return Promise.resolve(false);

  return new Promise((resolve) => {
    confirmationOpen = true;
    const dialog = document.createElement("dialog");
    dialog.className = "el-confirm-dialog";
    dialog.setAttribute("role", "alertdialog");
    dialog.setAttribute("aria-labelledby", "el-confirm-title");
    dialog.setAttribute("aria-describedby", "el-confirm-message");

    const title = document.createElement("h2");
    title.id = "el-confirm-title";
    title.textContent = "Confirm Action";

    const description = document.createElement("p");
    description.id = "el-confirm-message";
    description.textContent = message;

    const actions = document.createElement("div");
    actions.className = "el-confirm-actions";

    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "el-dialog-cancel";
    cancel.textContent = "Cancel";
    cancel.autofocus = true;

    const confirm = document.createElement("button");
    confirm.type = "button";
    confirm.className = "el-dialog-confirm";
    confirm.textContent = "Confirm";

    actions.append(cancel, confirm);
    dialog.append(title, description, actions);

    const previousFocus = document.activeElement;
    let settled = false;
    function finish(confirmed) {
      if (settled) return;
      settled = true;
      if (dialog.open) dialog.close();
      dialog.remove();
      confirmationOpen = false;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
      resolve(confirmed);
    }

    cancel.addEventListener("click", () => finish(false));
    confirm.addEventListener("click", () => finish(true));
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      finish(false);
    });
    dialog.addEventListener("close", () => finish(false));

    document.body.append(dialog);
    try {
      dialog.showModal();
      cancel.focus();
    } catch {
      // Never perform the requested action if confirmation cannot be shown.
      finish(false);
    }
  });
}

export function SiteErrorNotice({ message, onDismiss }) {
  if (!message) return null;

  return (
    <div className="el-page-error" role="alert">
      <span>{message}</span>
      <button
        type="button"
        className="el-dismiss-error"
        onClick={onDismiss}
        aria-label="Dismiss error"
      >
        ×
      </button>
    </div>
  );
}
