// Provider names and codes stay in the console. People get one plain sentence.
export function plain(e) {
  console.warn("[editside]", e.message);
  if (e.code === "user_limit") return "You have used your credits for now. They refill soon.";
  if (e.code === "quota") return "Today's free AI pictures are used up. Studio shots still work.";
  return /[a-z0-9]+: ?(busy|not_configured|failed|quota)|fetch failed|HTTP \d|timeout|abort/i.test(e.message) ? "This one did not come through. The free servers are busy." : e.message;
}
