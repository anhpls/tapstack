"use server";

import { createClient } from "@/lib/supabase/server";

// month + day only. one per person, every shop can celebrate it, no shop sees it
export async function saveBirthday(month: number, day: number) {
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1 || day > 31)
    return "Pick a month and day.";
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return "Sign in first.";
  const { error } = await supabase
    .from("birthdays")
    .upsert({ user_id: userId, month, day, updated_at: new Date().toISOString() });
  // the db rejects dates like apr 31
  return error ? "That date doesn't exist. Check the day." : null;
}
