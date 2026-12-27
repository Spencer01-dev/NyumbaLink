"use client";
import { useState } from "react";
import PropertyCard from "@/components/PropertyCard";
import TownMap from "@/components/TownMap";

const townOf = (p: any) => p.locations?.estate || p.locations?.town || "";

export default function Explorer({ properties, categories, initial }: {
  properties: any[]; categories: { name: string; slug: string }[]; initial: Record<string, string | undefined>;
}) {
  const [text, setText] = useState(initial.estate || "");
  const [town, setTown] = useState("");
  const [category, setCategory] = useState(initial.category || "");
  const [min, setMin] = useState(initial.min_rent || "");
  const [max, setMax] = useState(initial.max_rent || "");
  const [sort, setSort] = useState("new");

  // The map counts follow every filter except the chosen town.
  const matching = properties.filter(p =>
    [p.title, p.locations?.estate, p.locations?.town].join(" ").toLowerCase().includes(text.trim().toLowerCase()) &&
    (!category || p.property_categories?.slug === category) &&
    (!min || Number(p.monthly_rent) >= Number(min)) &&
    (!max || Number(p.monthly_rent) <= Number(max)));
  const counts: Record<string, number> = {};
  matching.forEach(p => { counts[townOf(p)] = (counts[townOf(p)] || 0) + 1; });
  const shown = matching.filter(p => !town || townOf(p) === town);
  if (sort === "low") shown.sort((a, b) => a.monthly_rent - b.monthly_rent);
  if (sort === "high") shown.sort((a, b) => b.monthly_rent - a.monthly_rent);

  return <div className="explore">
    <TownMap counts={counts} selected={town} onSelect={setTown} />
    <div>
      <input aria-label="Search by town, estate or title" placeholder="Enter town, estate or title…" value={text} onChange={e => setText(e.target.value)} />
      <h1 style={{ margin: "18px 0 10px", fontSize: 28, fontWeight: 800 }}>{shown.length} Listing{shown.length === 1 ? "" : "s"}{town && ` in ${town}`}</h1>
      {town && <button className="btn secondary mini" onClick={() => setTown("")}>Show all towns</button>}
      <div className="filters">
        <select aria-label="Property type" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">Property type</option>{categories.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
        <input aria-label="Minimum rent" type="number" placeholder="Min price" value={min} onChange={e => setMin(e.target.value)} />
        <input aria-label="Maximum rent" type="number" placeholder="Max price" value={max} onChange={e => setMax(e.target.value)} />
        <select aria-label="Sort by" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="new">Newest</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option>
        </select>
      </div>
      <div className="grid">{shown.map(p => <PropertyCard key={p.id} property={p} />)}</div>
      {!shown.length && <p className="card" style={{ padding: 25 }}>No matching published properties.</p>}
    </div>
  </div>;
}
