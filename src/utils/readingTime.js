export function estimateReadingTimeMinutes(markdown) {
  const text = String(markdown || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`[\]()!-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const words = text ? text.split(" ").length : 0;
  const wpm = 200;
  return Math.max(1, Math.ceil(words / wpm));
}
