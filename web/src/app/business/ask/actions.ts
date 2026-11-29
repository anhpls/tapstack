"use server";

import Anthropic from "@anthropic-ai/sdk";
import { getCurrentShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getOverviewStats } from "@/lib/data/stats";
import { getDeals, getDrift, getInsights, getTodayVsTypical } from "@/lib/data/analytics";
import { getFeed } from "@/lib/data/feed";
import { getCustomers } from "@/lib/data/customers";

export type AskResult = { answer?: string; stat?: string; statLabel?: string; error?: string };

// override with ANTHROPIC_MODEL if you want a different one
const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5";

// every tool only reads this shop's numbers through the same functions the dashboard uses
const tools: Anthropic.Messages.Tool[] = [
  {
    name: "overview_stats",
    description: "Visits, new members, rewards redeemed and % of customers who came back 2+ times, for the last N days and the N days before that.",
    input_schema: { type: "object", properties: { days: { type: "integer", enum: [7, 30, 90] } }, required: ["days"] },
  },
  {
    name: "deal_results",
    description: "Every deal that has run: visits during it vs expected (same days and hours the 4 weeks before), extra visits, lift, new members, bonus stamps given.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "drifting_regulars",
    description: "Regulars with 3+ visits who are now well past their usual gap between visits, most overdue first.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "shop_patterns",
    description: "Busy hours by weekday and hour (last 30 days, shop local time, dow 1 = Monday), typical visits per weekday, days between visits, reward health, loyalty funnel, signup cohorts, how members joined.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "today_by_hour",
    description: "Visits today by hour vs the same weekday over the last 4 weeks (typical, low, high).",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "customers",
    description: "Every member with status (Reward ready, New, Regular, Slipping away, Lapsed), visit count, last visit and stamps.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "recent_activity",
    description: "Stamps, rewards, paper card transfers and new members from the last 7 days, newest first.",
    input_schema: { type: "object", properties: {} },
  },
];

async function runTool(name: string, input: Record<string, unknown>, shopId: string, tz: string) {
  switch (name) {
    case "overview_stats": {
      const days = [7, 30, 90].includes(Number(input.days)) ? (Number(input.days) as 7 | 30 | 90) : 30;
      return getOverviewStats(shopId, days);
    }
    case "deal_results":
      return getDeals(shopId);
    case "drifting_regulars":
      return getDrift(shopId, 20);
    case "shop_patterns":
      return getInsights(shopId, tz);
    case "today_by_hour":
      return getTodayVsTypical(shopId, tz);
    case "customers":
      return (await getCustomers(shopId)).customers.slice(0, 200); // keep it small
    case "recent_activity":
      return getFeed(shopId, { limit: 100, days: 7 });
    default:
      return { error: `unknown tool ${name}` };
  }
}

// pull the json out of the reply, or fall back to plain text
function parse(text: string): AskResult {
  const match = text.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const j = JSON.parse(match[0]);
      if (typeof j.answer === "string") {
        return { answer: j.answer, stat: typeof j.stat === "string" ? j.stat : undefined, statLabel: typeof j.statLabel === "string" ? j.statLabel : undefined };
      }
    } catch {
      // not json, use the text as is
    }
  }
  return { answer: text.trim() };
}

export async function askShop(question: string): Promise<AskResult> {
  const q = question.trim().slice(0, 300);
  if (!q) return { error: "Type a question first." };
  if (!process.env.ANTHROPIC_API_KEY) {
    // no key = ask is switched off. say so plainly instead of sounding broken
    return { error: "Ask is paused for now while Tapstack is in alpha. It's coming back soon." };
  }

  const shop = await getCurrentShop();
  if (shop.isDemo) {
    const supabase = await createClient();
    const { data: ok } = await supabase.rpc("demo_ask_ok", { p_shop_id: shop.id });
    if (!ok) return { error: "That's all the questions the demo gets. Sign up to ask your own shop as much as you like." };
  }
  const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment

  const system = [
    `You answer questions for the team at ${shop.name}, a shop using Tapstack for loyalty stamp cards.`,
    "Always use the tools to get real numbers. Never make up a number. If the data can't answer the question, say so plainly and suggest what would.",
    "Customers are only known by member number (like TS-1000028), which is fine to mention.",
    "Reply with only a JSON object, no markdown:",
    '{"answer": "2 or 3 short plain sentences with a clear next step", "stat": "one headline number, like +22% or 4 or 2–5 PM", "statLabel": "what that number means, under 8 words"}',
  ].join("\n");

  const messages: Anthropic.Messages.MessageParam[] = [{ role: "user", content: q }];

  try {
    // let it look things up a few times, then it has to answer
    for (let step = 0; step < 5; step++) {
      const res = await client.messages.create({ model: MODEL, max_tokens: 700, system, tools, messages });

      if (res.stop_reason !== "tool_use") {
        const text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
        return parse(text);
      }

      messages.push({ role: "assistant", content: res.content });
      const results: Anthropic.Messages.ToolResultBlockParam[] = [];
      for (const block of res.content) {
        if (block.type !== "tool_use") continue;
        const out = await runTool(block.name, (block.input ?? {}) as Record<string, unknown>, shop.id, shop.timezone);
        results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(out) });
      }
      messages.push({ role: "user", content: results });
    }
    return { error: "That one took too many steps. Try asking it a simpler way." };
  } catch (e) {
    console.error("ask failed", e);
    return { error: "Couldn't get an answer right now. Try again in a moment." };
  }
}
