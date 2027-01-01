// Money, from "$3.50" to the far end of the dictionary.
const SMALL = ["", "", "million", "billion", "trillion", "quadrillion", "quintillion", "sextillion", "septillion", "octillion", "nonillion"];
const ONES = ["", "un", "duo", "tre", "quattuor", "quin", "sex", "septen", "octo", "novem"];
const TENS = ["", "decillion", "vigintillion", "trigintillion", "quadragintillion", "quinquagintillion", "sexagintillion", "septuagintillion", "octogintillion", "nonagintillion"];

function nameOf(group) {
  if (group < SMALL.length) return SMALL[group];
  const n = group - 1;
  return n < 100 ? ONES[n % 10] + TENS[Math.floor(n / 10)] : "centillion";
}
export function money(amount) {
  if (!Number.isFinite(amount)) return "$∞";
  if (amount < 100) return `$${amount < 10 || amount % 1 ? amount.toFixed(2) : amount}`.replace(/\.00$/, "");
  if (amount < 1e6) return `$${Math.floor(amount).toLocaleString("en-US")}`;
  let group = Math.floor(Math.log10(amount) / 3);
  let lead = amount / 10 ** (group * 3);
  if (lead >= 999.5) ((lead /= 1000), group++);
  return `$${lead.toFixed(lead < 10 ? 2 : lead < 100 ? 1 : 0)} ${nameOf(group)}`;
}
