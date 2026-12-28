"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PropertyCard from "@/components/PropertyCard";
import ListingMap, { type MapItem } from "@/components/ListingMap";
import { POI_KINDS, type LatLng, type PoiKind, type Route, distanceKm, drivingRoute, mapsLink, pointFor } from "@/lib/geo";

const KINDS = Object.keys(POI_KINDS) as PoiKind[];

export default function Explorer({ properties, categories, initial }: {
  properties: any[]; categories: { name: string; slug: string }[]; initial: Record<string, string | undefined>;
}) {
  const [text, setText] = useState(initial.estate || "");
  const [category, setCategory] = useState(initial.category || "");
  const [min, setMin] = useState(initial.min_rent || "");
  const [max, setMax] = useState(initial.max_rent || "");
  const [sort, setSort] = useState("new");
  const [selectedId, setSelectedId] = useState("");
  const [user, setUser] = useState<LatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [route, setRoute] = useState<Route | null>(null);
  const [routing, setRouting] = useState(false);
  const [kinds, setKinds] = useState<PoiKind[]>([]);
  const [notice, setNotice] = useState("");

  const shown = useMemo(() => {
    const list = properties.filter(p =>
      [p.title, p.locations?.estate, p.locations?.town, p.address_description].join(" ").toLowerCase().includes(text.trim().toLowerCase()) &&
      (!category || p.property_categories?.slug === category) &&
      (!min || Number(p.monthly_rent) >= Number(min)) &&
      (!max || Number(p.monthly_rent) <= Number(max)));
    if (sort === "low") list.sort((a, b) => a.monthly_rent - b.monthly_rent);
    if (sort === "high") list.sort((a, b) => b.monthly_rent - a.monthly_rent);
    return list;
  }, [properties, text, category, min, max, sort]);

  const items: MapItem[] = useMemo(() => shown.map(p => {
    const { pos, approx } = pointFor(p);
    return { id: p.id, title: p.title, price: Number(p.monthly_rent), pos, approx };
  }), [shown]);

  const selected = shown.find(p => p.id === selectedId) || null;
  const selectedPoint = useMemo(() => (selected ? pointFor(selected) : null), [selected]);

  // Road route from the visitor's location to the selected listing.
  useEffect(() => {
    setRoute(null);
    if (!user || !selectedPoint || selectedPoint.approx) { setRouting(false); return; }
    let gone = false;
    setRouting(true);
    drivingRoute(user, selectedPoint.pos)
      .then(r => { if (!gone) setRoute(r); })
      .finally(() => { if (!gone) setRouting(false); });
    return () => { gone = true; };
  }, [user, selectedPoint]);

  function locate() {
    if (!navigator.geolocation) { setNotice("This browser cannot share its location."); return; }
    setLocating(true);
    setNotice("");
    navigator.geolocation.getCurrentPosition(
      pos => { setUser([pos.coords.latitude, pos.coords.longitude]); setLocating(false); },
      () => { setLocating(false); setNotice("Location was not shared. Allow location access in your browser and try again."); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }

  const toggleKind = (k: PoiKind) => setKinds(kinds.includes(k) ? kinds.filter(x => x !== k) : [...kinds, k]);
  const distanceTo = (p: any) => {
    const point = pointFor(p);
    return user && !point.approx ? distanceKm(user, point.pos) : undefined;
  };

  return <div className="explore">
    <div className="mapcol">
      <div className="chips" role="group" aria-label="Nearby places">
        {KINDS.map(k => <button key={k} type="button" className={kinds.includes(k) ? "chip on" : "chip"} aria-pressed={kinds.includes(k)} onClick={() => toggleKind(k)}>
          {POI_KINDS[k].emoji} {POI_KINDS[k].label}
        </button>)}
      </div>
      <ListingMap items={items} selectedId={selectedId} onSelect={setSelectedId} user={user} route={route} kinds={kinds} onNotice={setNotice} />
      {selected && selectedPoint && <section className="card selpanel">
        <div>
          <b>{selected.title}</b>
          <div className="muted small">KSh {Number(selected.monthly_rent).toLocaleString("en-KE")} per month · {selected.locations?.estate || selected.locations?.town}</div>
          {selected.address_description && <div className="small">Near: {selected.address_description}</div>}
        </div>
        {selectedPoint.approx
          ? <p className="warn">The landlord has not set this house's exact spot yet, so directions are not available. Contact the landlord or view the details.</p>
          : <div className="selactions">
              {!user && <button type="button" className="btn" onClick={locate} disabled={locating}>{locating ? "Finding you…" : "Get directions from me"}</button>}
              {user && routing && <span className="muted small">Finding the route…</span>}
              {user && route && <b className="small">
                {route.km.toFixed(1)} km{route.minutes != null ? ` · about ${Math.max(1, Math.round(route.minutes))} min by car` : ""}
                {route.straight ? " (straight line; road route unavailable)" : ""}
              </b>}
              <a className="btn secondary mini" href={mapsLink(selectedPoint.pos, user, "walking")} target="_blank" rel="noreferrer">Walk there</a>
              <a className="btn secondary mini" href={mapsLink(selectedPoint.pos, user, "driving")} target="_blank" rel="noreferrer">Drive there</a>
            </div>}
        <div className="selactions"><Link className="btn mini" href={`/properties/${selected.id}`}>Details</Link></div>
      </section>}
    </div>

    <div>
      <input aria-label="Search by town, estate or title" placeholder="Enter town, estate or title…" value={text} onChange={e => setText(e.target.value)} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", margin: "18px 0 10px" }}>
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>{shown.length} Listing{shown.length === 1 ? "" : "s"}</h1>
        <Link className="btn secondary mini" href="/compare">♥ Compare saved</Link>
        <button type="button" className="btn secondary mini" onClick={locate} disabled={locating}>
          {locating ? "Finding you…" : user ? "Refresh my location" : "Use my location"}
        </button>
      </div>
      {notice && <p role="status" className="muted small">{notice}</p>}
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
      <div className="grid">
        {shown.map(p => <PropertyCard key={p.id} property={p} selected={p.id === selectedId}
          onPick={() => setSelectedId(p.id)} distanceKm={distanceTo(p)} approx={pointFor(p).approx} />)}
      </div>
      {!shown.length && <p className="card" style={{ padding: 25 }}>No matching published properties.</p>}
    </div>
  </div>;
}
