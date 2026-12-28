"use client";
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import { POI_KINDS, fetchPois, type LatLng, type Poi, type PoiKind, type Route } from "@/lib/geo";

export type MapItem = { id: string; title: string; price: number; pos: LatLng; approx: boolean };
type Kit = { L: any; map: any; items: any; pois: any; me: any; line: any };

type Props = {
  items: MapItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  user: LatLng | null;
  route: Route | null;
  kinds: PoiKind[];
  onNotice: (message: string) => void;
};

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const short = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));

export default function ListingMap(props: Props) {
  const box = useRef<HTMLDivElement>(null);
  const kit = useRef<Kit | null>(null);
  const latest = useRef(props);
  latest.current = props;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [pois, setPois] = useState<Poi[]>([]);

  async function loadPois() {
    const k = kit.current;
    const { kinds, onNotice } = latest.current;
    if (!k) return;
    if (!kinds.length) { setPois([]); return; }
    const b = k.map.getBounds();
    try {
      setPois(await fetchPois(kinds, { south: b.getSouth(), west: b.getWest(), north: b.getNorth(), east: b.getEast() }));
      onNotice("");
    } catch {
      setPois([]);
      onNotice("Could not load nearby places right now. Try again in a moment.");
    }
  }

  useEffect(() => {
    let gone = false;
    import("leaflet").then(L => {
      if (gone || !box.current) return;
      const map = L.map(box.current).setView([0.07, 37.6], 13);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
      kit.current = {
        L, map,
        items: L.layerGroup().addTo(map), pois: L.layerGroup().addTo(map),
        me: L.layerGroup().addTo(map), line: L.layerGroup().addTo(map),
      };
      map.on("moveend", () => {
        clearTimeout(timer.current);
        timer.current = setTimeout(loadPois, 600);
      });
      setReady(true);
    });
    return () => {
      gone = true;
      clearTimeout(timer.current);
      kit.current?.map.remove();
      kit.current = null;
    };
  }, []);

  useEffect(() => { if (ready) loadPois(); }, [ready, props.kinds.join(",")]);

  // Listing price markers.
  useEffect(() => {
    const k = kit.current;
    if (!k) return;
    const { L } = k;
    k.items.clearLayers();
    props.items.forEach(it => {
      const sel = it.id === props.selectedId;
      const icon = L.divIcon({
        className: "",
        iconSize: null,
        html: `<div class="pin${sel ? " on" : ""}${it.approx ? " approx" : ""}">KSh ${short(it.price)}</div>`,
      });
      L.marker(it.pos, { icon, title: it.title, zIndexOffset: sel ? 1000 : 0 })
        .on("click", () => latest.current.onSelect(it.id))
        .addTo(k.items);
    });
  }, [ready, props.items, props.selectedId]);

  // Fit the map to the listings, unless one is selected.
  useEffect(() => {
    const k = kit.current;
    if (!k || !props.items.length || props.selectedId) return;
    k.map.fitBounds(props.items.map(i => i.pos), { padding: [30, 30], maxZoom: 15 });
  }, [ready, props.items]);

  // Zoom to the selected listing.
  useEffect(() => {
    const k = kit.current;
    const it = props.items.find(i => i.id === props.selectedId);
    if (k && it) k.map.flyTo(it.pos, Math.max(k.map.getZoom(), 15), { duration: 0.6 });
  }, [props.selectedId]);

  // Named landmarks around the selected house, shown without pressing any button.
  const [near, setNear] = useState<Poi[]>([]);
  const chosen = props.items.find(i => i.id === props.selectedId && !i.approx);
  useEffect(() => {
    setNear([]);
    if (!chosen) return;
    let gone = false;
    const [lat, lng] = chosen.pos, d = 0.0054; // about 600 m each way
    fetchPois(Object.keys(POI_KINDS) as PoiKind[], { south: lat - d, west: lng - d, north: lat + d, east: lng + d })
      .then(found => {
        const far = (p: Poi) => (p.lat - lat) ** 2 + (p.lng - lng) ** 2;
        if (!gone) setNear(found.sort((a, b) => far(a) - far(b)).slice(0, 8));
      })
      .catch(() => {});
    return () => { gone = true; };
  }, [props.selectedId]);

  // Nearby places.
  useEffect(() => {
    const k = kit.current;
    if (!k) return;
    const { L } = k;
    k.pois.clearLayers();
    const named = new Set(near.map(p => p.id));
    [...near, ...pois.filter(p => !named.has(p.id))].forEach(p => {
      const kind = POI_KINDS[p.kind];
      L.marker([p.lat, p.lng], {
        icon: L.divIcon({ className: "", iconSize: null, html: `<div class="poi">${kind.emoji}</div>` }),
      }).bindTooltip(named.has(p.id) ? esc(p.name) : `${esc(kind.label)}: ${esc(p.name)}`, { permanent: named.has(p.id), direction: "top" }).addTo(k.pois);
    });
  }, [ready, pois, near]);

  // User location and route.
  useEffect(() => {
    const k = kit.current;
    if (!k) return;
    const { L } = k;
    k.me.clearLayers();
    if (props.user) {
      L.circleMarker(props.user, { radius: 8, color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 })
        .bindTooltip("You are here").addTo(k.me);
    }
    k.line.clearLayers();
    if (props.route) {
      L.polyline(props.route.coords, {
        color: "#2563eb", weight: 5, opacity: 0.85,
        dashArray: props.route.straight ? "6 8" : undefined,
      }).addTo(k.line);
    }
  }, [ready, props.user, props.route]);

  return <div ref={box} className="map" aria-label="Map of listings and nearby places" />;
}
