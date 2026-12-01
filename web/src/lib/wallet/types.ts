// one card in the customer's stack, whatever it came from
export type WalletSource = "tapstack" | "paper" | "program";
export type WalletKind = "stamps" | "points" | "code";
export type Level = { points: number; name: string };

export type WalletCard = {
  id: string; // membership id, or personal card id
  source: WalletSource;
  shopId: string | null;
  name: string;
  group: "Coffee" | "Boba and bakery" | "Restaurants";
  color: string;
  kind: WalletKind;
  balance: number; // stamps or points. pending stamps for paper cards
  need: number; // stamps for the reward, or first points rung
  reward: string;
  levels: Level[]; // points ladder, low to high
  memberNumber: string | null; // tapstack cards
  code: string | null; // program cards: what the cashier scans or types
  codeFormat: "barcode" | "qr" | "number" | "phone" | null;
};

export const GROUP_OF: Record<string, WalletCard["group"]> = {
  cafe: "Coffee",
  boba: "Boba and bakery",
  bakery: "Boba and bakery",
  restaurant: "Restaurants",
};

// can they use something right now?
export const isReady = (c: WalletCard) =>
  c.source === "tapstack" && (c.kind === "points" ? c.levels.some((l) => c.balance >= l.points) : c.balance >= c.need);

// the best reward they've unlocked (points) or the one reward (stamps)
export const readyReward = (c: WalletCard) =>
  c.kind === "points" ? [...c.levels].reverse().find((l) => c.balance >= l.points)?.name ?? c.reward : c.reward;

// same wording as the ios card footer
export function footer(c: WalletCard) {
  if (c.source === "program") return "Show this at the register";
  if (c.source === "paper") return `${c.balance} stamps waiting for the shop to check`;
  if (c.kind === "points") {
    const next = c.levels.find((l) => l.points > c.balance);
    const reached = c.levels.filter((l) => l.points <= c.balance).length;
    if (next) return reached ? `${reached} reward${reached === 1 ? "" : "s"} ready · ${next.points - c.balance} pts to ${next.name}` : `${next.points - c.balance} pts to: ${next.name}`;
    return "Every reward unlocked";
  }
  const left = c.need - c.balance;
  if (left <= 0) return `Reward ready: ${c.reward}`;
  return left === 1 ? `1 visit from: ${c.reward}` : `${left} visits till: ${c.reward}`;
}
