const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const STEPS = [["day", 86400e3], ["hour", 3600e3], ["minute", 60e3]];

export function ago(time) {
  const passed = Date.now() - time;
  if (passed > 7 * 86400e3) return new Date(time).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
  for (const [unit, length] of STEPS) if (passed >= length) return relative.format(-Math.floor(passed / length), unit);
  return "just now";
}

export const clock = (time) => new Date(time).toLocaleString("en", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
