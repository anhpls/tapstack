// stamps shops and points shops use the same deals, analytics and wording, just a different word.
// say() swaps the word so a points shop never sees "stamps"
export function say(text: string, points: boolean) {
  if (!points) return text;
  return text
    .replace(/\bStamps\b/g, "Points")
    .replace(/\bStamp\b/g, "Points") // "Double Stamp Weekend" -> "Double Points Weekend"
    .replace(/\bstamps\b/g, "points")
    .replace(/\bstamp\b/g, "point");
}
