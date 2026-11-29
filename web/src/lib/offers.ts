// offers: real discounts used at the counter. shared by the deals page, the counter and the app wording

export type OfferKind = "bogo" | "percent" | "amount" | "addon" | "price";
export type LimitKind = "once" | "weekly" | "first" | "none";

export type OfferLike = {
  kind: string;
  item: string | null;
  free_item?: string | null;
  value: number | null;
  min_spend: number | null;
};

const money = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

// "Buy 1 latte, get 1 free", "20% off pastries", "$5 off $30 or more"...
export function describeOffer(o: OfferLike) {
  const item = o.item?.trim();
  const v = Number(o.value ?? 0);
  const min = o.min_spend ? ` on $${Number(o.min_spend)} or more` : "";
  switch (o.kind) {
    case "bogo":
      return item ? `Buy 1 ${item.toLowerCase()}, get 1 free` : "Buy 1, get 1 free";
    case "percent":
      return `${v}% off ${item ? item.toLowerCase() : "your bill"}${min}`;
    case "amount":
      return `${money(v)} off${item ? ` ${item.toLowerCase()}` : ""}${min || " your bill"}`;
    case "addon":
      return `Free ${(o.free_item || "add-on").toLowerCase()}${item ? ` with any ${item.toLowerCase()}` : ""}`;
    case "price":
      return `${money(v)} ${item ? item.toLowerCase() : "special"}`;
    default:
      return "Offer";
  }
}

// the big number on the coupon stub
export function offerStub(o: OfferLike) {
  const v = Number(o.value ?? 0);
  if (o.kind === "bogo") return "1+1";
  if (o.kind === "percent") return `${v}%`;
  if (o.kind === "amount" || o.kind === "price") return money(v);
  return "FREE";
}

export function limitLabel(kind: string, n: number | null) {
  if (kind === "once") return "Once per customer";
  if (kind === "weekly") return `${n ?? 1} per customer a week`;
  if (kind === "first") return `First ${n ?? 50} people`;
  return "No limit";
}

export const OFFER_KINDS: { key: OfferKind; big: string; name: string; sub: string }[] = [
  { key: "bogo", big: "1+1", name: "Buy 1 get 1", sub: "Bring a friend" },
  { key: "percent", big: "%", name: "% off", sub: "An item or the bill" },
  { key: "amount", big: "$", name: "$ off", sub: "Off a bill or item" },
  { key: "addon", big: "+", name: "Free add-on", sub: "Topping, side, shot" },
  { key: "price", big: "$3", name: "Special price", sub: "Happy hour pricing" },
];
