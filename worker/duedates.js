// GET /api/due-dates: the "Key dates ahead" rows of /compliance-calendar as JSON, for the iPhone app.
// The page stays the only place where dates are edited.
import { json } from "./util.js";

const text = (h) => h.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").trim();

export async function dueDates(request, env) {
  const page = await env.ASSETS.fetch(new URL("/compliance-calendar", request.url));
  const rows = (await page.text()).matchAll(/<tr data-d="(\d{4}-\d\d-\d\d)"[^>]*><td>.*?<\/td><td>(.*?)<\/td><td>(.*?)<\/td>/g);
  const dates = [...rows].map(([, date, area, what]) => ({ date, area: text(area), what: text(what) }));
  return dates.length ? json(dates) : json({ error: "No dates" }, 503);
}
