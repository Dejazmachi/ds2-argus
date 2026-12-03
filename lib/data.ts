import { getSupabase } from "./supabase";
import { fixtureItems, type Item } from "./fixtures";

// Real data when Supabase is configured, fixtures otherwise.
export async function listItems(): Promise<Item[]> {
  const db = getSupabase();
  if (!db) return fixtureItems;
  const { data, error } = await db.from("items").select("*").order("created_at");
  if (error || !data?.length) return fixtureItems;
  return data as Item[];
}
