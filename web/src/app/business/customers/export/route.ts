import { getCurrentShop } from "@/lib/auth";
import { getCustomers } from "@/lib/data/customers";

// wrap anything with commas, quotes or newlines so spreadsheets read it right
const cell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// download every member as a csv (members, visits, stamps, tags, notes)
export async function GET() {
  const shop = await getCurrentShop(); // staff only, redirects otherwise
  const { customers } = await getCustomers(shop.id);

  const header = ["Member", "Status", "Joined", "Joined via", "Visits", "Usual gap (days)", "Last visit", "Stamps", "Rewards", "Tags", "Notes"];
  const rows = customers.map((c) => [
    c.member_number, c.status, c.joined_at?.slice(0, 10), c.joinedVia, c.visits, c.avg_gap_days ?? "",
    c.last_visit?.slice(0, 10) ?? "", c.balance, c.rewards, c.tags.join("; "), c.note ?? "",
  ]);
  const csv = [header, ...rows].map((r) => r.map(cell).join(",")).join("\n");

  const name = `${shop.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-customers.csv`;
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "no-store", // never cache customer data
    },
  });
}
