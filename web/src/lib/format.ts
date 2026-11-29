// small shared formatters

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// 0.218 -> "+22%", -0.05 -> "−5%"
export const pctChange = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(Math.round(x * 100))}%`;

// +3 / −3
export const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n)}`;
