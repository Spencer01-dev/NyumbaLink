import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import Explorer from "@/components/Explorer";

export default async function Properties({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const initial = await searchParams;
  let properties: any[] = [];
  let error = "";
  try { properties = await api<any[]>("/properties?limit=100"); } catch (e) { error = e instanceof Error ? e.message : "Unable to load listings"; }
  const categories = (await supabase?.from("property_categories").select("name,slug").order("name"))?.data || [];
  return <main className="wide">
    {error && <p className="muted">API notice: {error}. Start the backend and configure Supabase.</p>}
    <Explorer properties={properties} categories={categories} initial={initial} />
  </main>;
}
