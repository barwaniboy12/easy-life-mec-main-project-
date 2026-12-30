// Keep these ranges aligned with backend/accounts/phone_validation.py.
const LOCAL_PHONE_PATTERN =
  "(?:90[1-9][0-9]{5}|9[1-9][0-9]{6}|7[12456789][0-9]{6}|2[1-6][0-9]{6})";

export const OMANI_PHONE_PATTERN = "(?:\\+968)?" + LOCAL_PHONE_PATTERN;
export const OMANI_PHONE_ERROR =
  "Enter a valid Omani phone number (8 digits, optionally starting with +968).";
export const OMANI_PHONE_PLACEHOLDER = "Enter Omani phone number";

const completePhonePattern = new RegExp("^(?:" + OMANI_PHONE_PATTERN + ")$");

export function normalizeOmaniPhone(value) {
  if (
    typeof value !== "string" ||
    ![8, 12].includes(value.length) ||
    !completePhonePattern.test(value)
  ) {
    return "";
  }
  return value.startsWith("+968") ? value : "+968" + value;
}
