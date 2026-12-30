export async function api(path, body) {
  const options = { credentials: "same-origin", cache: "no-store" };
  if (body !== undefined) {
    const csrf = await fetch("/api/accounts/csrf/", {
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!csrf.ok) throw new Error("Unable to obtain a security token. Refresh and try again.");
    const { csrfToken } = await csrf.json();
    options.method = "POST";
    options.headers = { "X-CSRFToken": csrfToken };
    if (body instanceof FormData) {
      options.body = body;
    } else {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }
  }
  const response = await fetch(path, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const details =
      data.errors &&
      Object.values(data.errors)
        .flat()
        .map((item) => item.message)
        .join(" ");
    const err = new Error(
      details || data.message || "Unable to complete the request. Please try again."
    );
    err.status = response.status;
    throw err;
  }
  return data;
}

export const SERVICE_NAMES = {
  painting: "Painting",
  electrical: "Electrical Work",
  plumbing: "Plumbing",
  carpentry: "Carpentry",
  "air-conditioning": "Air Conditioning Maintenance",
  "home-cleaning": "Home Cleaning",
  "pest-control": "Pest Control",
  tiling: "Tiling and Flooring",
  gardening: "Gardening and Landscaping",
  "metal-work": "Metal Work",
};
export const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const money = (value) => Number(value || 0).toFixed(3) + " OMR";
export const displayDate = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
