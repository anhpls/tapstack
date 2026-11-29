import { Plus, Gift, Check, UserPlus } from "lucide-react";
import type { FeedItem } from "@/lib/feed";
import { plural } from "@/lib/format";

// how each kind of event looks
export function describeFeedItem(item: FeedItem) {
  switch (item.kind) {
    case "stamp":
      return {
        text: `${plural(item.amount, "stamp")} given to`,
        detail: item.bonus ? `+${plural(item.bonus, "bonus stamp")} from a deal` : "At the counter",
        icon: Plus,
        tint: "bg-sand-soft",
        ink: "text-sand-ink",
      };
    case "reward":
      return {
        text: "Reward redeemed by",
        detail: `${plural(item.amount, "stamp")} used`,
        icon: Gift,
        tint: "bg-rose-soft",
        ink: "text-rose-ink",
      };
    case "transfer":
      return {
        text: "Paper card verified for",
        detail: `${plural(item.amount, "paper stamp")} moved over`,
        icon: Check,
        tint: "bg-blue-soft",
        ink: "text-blue-ink",
      };
    default:
      return {
        text: "New member joined",
        detail: "New card at your shop",
        icon: UserPlus,
        tint: "bg-sage-soft",
        ink: "text-sage-ink",
      };
  }
}

