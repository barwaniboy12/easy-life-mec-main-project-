#!/usr/bin/env python3
"""Easy Life frontend-only update. Run from the project root.

Replaces the existing browser confirmations and error alerts without
overwriting complete React components. No dependencies or database access.
"""
from datetime import datetime
from pathlib import Path
import os
import re
import shutil
import sys

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
DIALOG_JSX = 'import React from "react";\nimport "./SiteDialogs.css";\n\nlet confirmationOpen = false;\n\n// This is a styled HTML dialog inside Easy Life, not window.confirm().\nexport function confirmInPage(message) {\n  if (confirmationOpen) return Promise.resolve(false);\n\n  return new Promise((resolve) => {\n    confirmationOpen = true;\n    const dialog = document.createElement("dialog");\n    dialog.className = "el-confirm-dialog";\n    dialog.setAttribute("role", "alertdialog");\n    dialog.setAttribute("aria-labelledby", "el-confirm-title");\n    dialog.setAttribute("aria-describedby", "el-confirm-message");\n\n    const title = document.createElement("h2");\n    title.id = "el-confirm-title";\n    title.textContent = "Confirm Action";\n\n    const description = document.createElement("p");\n    description.id = "el-confirm-message";\n    description.textContent = message;\n\n    const actions = document.createElement("div");\n    actions.className = "el-confirm-actions";\n\n    const cancel = document.createElement("button");\n    cancel.type = "button";\n    cancel.className = "el-dialog-cancel";\n    cancel.textContent = "Cancel";\n    cancel.autofocus = true;\n\n    const confirm = document.createElement("button");\n    confirm.type = "button";\n    confirm.className = "el-dialog-confirm";\n    confirm.textContent = "Confirm";\n\n    actions.append(cancel, confirm);\n    dialog.append(title, description, actions);\n\n    const previousFocus = document.activeElement;\n    let settled = false;\n    function finish(confirmed) {\n      if (settled) return;\n      settled = true;\n      if (dialog.open) dialog.close();\n      dialog.remove();\n      confirmationOpen = false;\n      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {\n        previousFocus.focus({ preventScroll: true });\n      }\n      resolve(confirmed);\n    }\n\n    cancel.addEventListener("click", () => finish(false));\n    confirm.addEventListener("click", () => finish(true));\n    dialog.addEventListener("cancel", (event) => {\n      event.preventDefault();\n      finish(false);\n    });\n    dialog.addEventListener("close", () => finish(false));\n\n    document.body.append(dialog);\n    try {\n      dialog.showModal();\n      cancel.focus();\n    } catch {\n      // Never perform the requested action if confirmation cannot be shown.\n      finish(false);\n    }\n  });\n}\n\nexport function SiteErrorNotice({ message, onDismiss }) {\n  if (!message) return null;\n\n  return (\n    <div className="el-page-error" role="alert">\n      <span>{message}</span>\n      <button\n        type="button"\n        className="el-dismiss-error"\n        onClick={onDismiss}\n        aria-label="Dismiss error"\n      >\n        ×\n      </button>\n    </div>\n  );\n}\n'
DIALOG_CSS = "/* Easy Life's shared confirmation dialog and inline error notices. */\n.el-confirm-dialog {\n  position: fixed;\n  inset: 0;\n  box-sizing: border-box;\n  width: min(420px, calc(100% - 32px));\n  max-height: calc(100dvh - 32px);\n  overflow: auto;\n  margin: auto;\n  padding: 28px;\n  border: 1px solid #d5e3ed;\n  border-radius: 14px;\n  background: #ffffff;\n  color: #18324e;\n  font-family: Arial, Helvetica, sans-serif;\n  text-align: left;\n  box-shadow: 0 10px 40px rgba(18, 49, 70, 0.22);\n}\n\n.el-confirm-dialog::backdrop {\n  background: rgba(18, 49, 70, 0.45);\n}\n\n.el-confirm-dialog h2 {\n  margin: 0 0 12px;\n  color: #17476b;\n  font-size: 21px;\n  line-height: 1.3;\n  font-weight: 700;\n}\n\n.el-confirm-dialog p {\n  margin: 0;\n  color: #31536b;\n  font-size: 14px;\n  line-height: 1.65;\n  overflow-wrap: anywhere;\n}\n\n.el-confirm-actions {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: flex-end;\n  gap: 10px;\n  margin-top: 26px;\n}\n\n.el-dialog-cancel,\n.el-dialog-confirm {\n  padding: 11px 19px;\n  border-radius: 7px;\n  font: 700 13px/1.4 Arial, Helvetica, sans-serif;\n  cursor: pointer;\n}\n\n.el-dialog-cancel {\n  background: #ffffff;\n  color: #31536b;\n  border: 1px solid #d5e3ed;\n}\n.el-dialog-cancel:hover {\n  background: #eaf6ff;\n}\n.el-dialog-confirm {\n  background: #1681dc;\n  color: #ffffff;\n  border: 1px solid #1681dc;\n}\n.el-dialog-confirm:hover {\n  background: #0868bb;\n}\n.el-dialog-cancel:focus-visible,\n.el-dialog-confirm:focus-visible,\n.el-dismiss-error:focus-visible {\n  outline: 2px solid #80ceff;\n  outline-offset: 2px;\n}\n\n.el-page-error {\n  box-sizing: border-box;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 14px;\n  padding: 12px 15px;\n  margin: 12px 0 18px;\n  border: 1px solid #ffd1d1;\n  border-radius: 7px;\n  background: #fff0f0;\n  color: #a83232;\n  font-size: 14px;\n  line-height: 1.5;\n  overflow-wrap: anywhere;\n}\n.el-page-error > span { flex: 1; min-width: 0; }\n.el-dismiss-error {\n  flex-shrink: 0;\n  padding: 2px 6px;\n  border: 0;\n  background: transparent;\n  color: #a83232;\n  cursor: pointer;\n  font-size: 22px;\n  line-height: 1;\n}\n.navbar + .el-page-error {\n  width: min(1060px, calc(100% - 40px));\n  margin: 12px auto;\n}\n@media (max-width: 480px) {\n  .el-confirm-dialog { padding: 22px; }\n}\n"

CONFIRM_RE = re.compile(r"\bwindow\s*\.\s*confirm\s*\(")
NATIVE_DIALOG_RE = re.compile(
    r"(?<![\w.])(?:window\s*\.\s*|globalThis\s*\.\s*)?"
    r"(?:alert|confirm|prompt)\s*\("
)

# The eight browser confirmations located in the existing project.
CONFIRM_COUNTS = {
    "BookingCards.jsx": 3,
    "ProviderDashboard.jsx": 1,
    "services.jsx": 1,
    "Admin.jsx": 1,
    "WorkerApplications.jsx": 1,
    "FirmApplications.jsx": 1,
}


def read_source(path):
    raw = path.read_bytes()
    return raw.decode("utf-8-sig").replace("\r\n", "\n")


def source_bytes(path, updated):
    raw = path.read_bytes()
    if b"\r\n" in raw and raw.count(b"\r\n") == raw.count(b"\n"):
        updated = updated.replace("\n", "\r\n")
    encoding = "utf-8-sig" if raw.startswith(b"\xef\xbb\xbf") else "utf-8"
    return updated.encode(encoding)


def replace_once(text, pattern, replacement, label):
    result, count = re.subn(pattern, lambda m: replacement(m) if callable(replacement) else replacement, text)
    if count != 1:
        raise ValueError(f"{label}: expected one match, found {count}.")
    return result


def insert_import(text, members):
    return f'import {{ {members} }} from "./SiteDialogs.jsx";\n' + text


def change_app(text):
    text = replace_once(
        text,
        r"((?:export\s+default\s+)?function\s+App\s*\(\s*\)\s*\{)",
        lambda m: m[0] + '\n  const [logoutError, setLogoutError] = React.useState("");',
        "App.jsx (App component)",
    )
    text = replace_once(
        text,
        r"(async\s+function\s+handleLogout\s*\(\s*\)\s*\{)",
        lambda m: m[0] + '\n    setLogoutError("");',
        "App.jsx (logout handler)",
    )
    for message in (
        "Unable to log out. Please try again.",
        "Unable to connect to the server.",
    ):
        text = replace_once(
            text,
            r'window\s*\.\s*alert\s*\(\s*["\']' + re.escape(message) + r'["\']\s*\)',
            f'setLogoutError("{message}")',
            f"App.jsx (logout error: {message})",
        )
    text = replace_once(
        text,
        r"</header>",
        '</header>\n\n      <SiteErrorNotice message={logoutError} onDismiss={() => setLogoutError("")} />',
        "App.jsx (navbar)",
    )
    return insert_import(text, "SiteErrorNotice")


def change_admin(text):
    text = replace_once(
        text,
        r"(function\s+Admin\s*\(\s*\)\s*\{)",
        lambda m: m[0] + '\n  const [accountActionError, setAccountActionError] = React.useState("");\n  const [editAccountError, setEditAccountError] = React.useState("");',
        "Admin.jsx (Admin component)",
    )
    text = replace_once(
        text,
        r"(async\s+function\s+deleteAccount\s*\([^)]*\)\s*\{)",
        lambda m: m[0] + '\n    setAccountActionError("");',
        "Admin.jsx (deactivation handler)",
    )
    text = replace_once(
        text,
        r"(async\s+function\s+saveAccount\s*\([^)]*\)\s*\{)",
        lambda m: m[0] + '\n    setEditAccountError("");',
        "Admin.jsx (save handler)",
    )
    alert_pattern = re.compile(r"window\s*\.\s*alert\s*\(\s*error\s*\.\s*message\s*\)")
    alert_matches = list(alert_pattern.finditer(text))
    delete_start = re.search(r"async\s+function\s+deleteAccount\b", text).start()
    save_start = re.search(r"async\s+function\s+saveAccount\b", text).start()
    if len(alert_matches) != 2 or not (delete_start < alert_matches[0].start() < save_start < alert_matches[1].start()):
        raise ValueError("Admin.jsx: the two expected account error alerts did not match.")
    alert_a, alert_b = alert_matches
    text = (text[:alert_a.start()] + "setAccountActionError(error.message || \"Unable to deactivate account.\")"
            + text[alert_a.end():alert_b.start()] + "setEditAccountError(error.message || \"Unable to save account.\")"
            + text[alert_b.end():])
    text = replace_once(
        text,
        r'(\{\s*loading\s*\?\s*\()',
        lambda m: '<SiteErrorNotice message={accountActionError} onDismiss={() => setAccountActionError("")} />\n\n        ' + m[0],
        "Admin.jsx (account list)",
    )
    text = replace_once(
        text,
        r'(<form\s+onSubmit\s*=\s*\{\s*saveAccount\s*\}\s*>)',
        lambda m: m[0] + '\n              <SiteErrorNotice message={editAccountError} onDismiss={() => setEditAccountError("")} />',
        "Admin.jsx (edit form)",
    )
    text = replace_once(
        text,
        r'onClick\s*=\s*\{\s*\(\s*\)\s*=>\s*setEditingAccount\s*\(\s*null\s*\)\s*\}',
        'onClick={() => { setEditAccountError(""); setEditingAccount(null); }}',
        "Admin.jsx (close edit form)",
    )
    return text


def main():
    if not (ROOT / "package.json").is_file() or not SRC.is_dir():
        raise ValueError("Move this Python file into your main Easy Life folder, next to package.json, then run it again.")

    targets = [SRC / name for name in CONFIRM_COUNTS] + [SRC / "App.jsx"]
    missing = [p.name for p in targets if not p.is_file()]
    if missing:
        raise ValueError("Missing React files: " + ", ".join(missing))

    helpers = {SRC / "SiteDialogs.jsx": DIALOG_JSX, SRC / "SiteDialogs.css": DIALOG_CSS}
    original = {p: read_source(p) for p in targets}
    if any(p.exists() for p in helpers):
        if all(p.is_file() and read_source(p) == code for p, code in helpers.items()) and not any(
            NATIVE_DIALOG_RE.search(s) for s in original.values()
        ):
            print("The Easy Life dialog update is already installed. No changes made.")
            return
        raise ValueError("A SiteDialogs file already exists. To protect your project, no files have been changed.")

    # Validate and prepare all edits in memory before writing a single file.
    updated = {}
    for name, expected in CONFIRM_COUNTS.items():
        path = SRC / name
        source = original[path]
        changed, count = CONFIRM_RE.subn("await confirmInPage(", source)
        if count != expected:
            raise ValueError(f"{name}: expected {expected} browser confirmations, found {count}.")
        if name == "Admin.jsx":
            changed = change_admin(changed)
            members = "confirmInPage, SiteErrorNotice"
        else:
            members = "confirmInPage"
        updated[path] = insert_import(changed, members)
    updated[SRC / "App.jsx"] = change_app(original[SRC / "App.jsx"])

    # Catch a newer or locally modified file with an additional native dialog.
    remaining = []
    for path in sorted(SRC.rglob("*")):
        if path.is_file() and path.suffix.lower() in {".js", ".jsx", ".ts", ".tsx"}:
            source = updated.get(path)
            if source is None:
                source = read_source(path)
            for match in NATIVE_DIALOG_RE.finditer(source):
                line = source.count("\n", 0, match.start()) + 1
                remaining.append(f"{path.relative_to(ROOT)}:{line}")
    if remaining:
        raise ValueError("Other browser dialogs were found. Share these locations so they can be updated safely: "
                         + ", ".join(remaining))

    data = {p: source_bytes(p, text) for p, text in updated.items()}
    data.update({p: text.encode("utf-8") for p, text in helpers.items()})
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
    backup = ROOT / f"dialog-update-backup-{stamp}"
    (backup / "src").mkdir(parents=True)
    for path in targets:
        shutil.copy2(path, backup / "src" / path.name)

    written = []
    temp_files = []
    try:
        for path, content in data.items():
            tmp = path.with_name(f".{path.name}.{stamp}.tmp")
            temp_files.append(tmp)
            tmp.write_bytes(content)
            os.replace(tmp, path)
            written.append(path)
    except Exception:
        for path in written:
            if path in original:
                shutil.copy2(backup / "src" / path.name, path)
            else:
                path.unlink(missing_ok=True)
        raise
    finally:
        for path in temp_files:
            path.unlink(missing_ok=True)

    print("SUCCESS: 8 browser confirmations and 4 browser alerts replaced.")
    print("The booking, scheduling, account and application logic was preserved.")
    print("Original files backed up in:", backup.name)
    print("Refresh the website to test the new dialogs.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("UPDATE STOPPED:", exc)
        print("Check the message above. If a matching file differs, send the message to ChatGPT.")
        sys.exit(1)
