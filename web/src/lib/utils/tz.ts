// fallback only. every shop has its own timezone column now, pass that in
export const SHOP_TZ = "America/Los_Angeles";

const DOWS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

// what time it is at the shop: yyyy-mm-dd, weekday (mon = 1) and hour as a decimal (14.5 = 2:30 pm)
export function shopClock(date = new Date(), tz = SHOP_TZ) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    dow: DOWS[get("weekday")] ?? 1,
    hour: Number(get("hour")) + Number(get("minute")) / 60,
  };
}

// 9 -> "9 AM", 13 -> "1 PM"
export const hourLabel = (h: number) => (h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`);

// 9 -> "9a", 13 -> "1p" for tight axis labels
export const hourShort = (h: number) => (h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`);

// keep in sync with the check in 032_pages_data.sql
export const TIMEZONES = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Phoenix",
  "America/Chicago",
  "America/New_York",
  "America/Anchorage",
  "Pacific/Honolulu",
] as const;

// friendly names for the settings picker
export const TIMEZONE_LABELS: Record<(typeof TIMEZONES)[number], string> = {
  "America/Los_Angeles": "Pacific (Los Angeles)",
  "America/Denver": "Mountain (Denver)",
  "America/Phoenix": "Arizona (no daylight saving)",
  "America/Chicago": "Central (Chicago)",
  "America/New_York": "Eastern (New York)",
  "America/Anchorage": "Alaska",
  "Pacific/Honolulu": "Hawaii",
};

// current time in ms. lives out here so server components don't call Date.now in render
export const nowMs = () => Date.now();
