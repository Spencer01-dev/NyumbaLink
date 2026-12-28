"use client";
import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

// Approximate town positions; listings do not store their own coordinates yet.
const TOWNS: Record<string, [number, number]> = {
  "Kiirua": [0.1198, 37.5591], "Meru Town": [0.047, 37.65], "Nkubu": [-0.065, 37.665],
  "Maua": [0.233, 37.94], "Timau": [0.087, 37.24],
};

export default function TownMap({ counts, selected, onSelect }: {
  counts: Record<string, number>; selected: string; onSelect: (town: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [kit, setKit] = useState<{ L: any; layer: any } | null>(null);

  useEffect(() => {
    let map: any, gone = false;
    import("leaflet").then(L => {
      if (gone || !box.current) return;
      map = L.map(box.current).fitBounds(Object.values(TOWNS), { padding: [30, 30] });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors" }).addTo(map);
      setKit({ L, layer: L.layerGroup().addTo(map) });
    });
    return () => { gone = true; map?.remove(); };
  }, []);

  useEffect(() => {
    if (!kit) return;
    kit.layer.clearLayers();
    Object.entries(TOWNS).forEach(([town, position]) => {
      const icon = kit.L.divIcon({ className: "", iconSize: [40, 40], html: `<div class="pin${selected === town ? " on" : ""}">${counts[town] || 0}</div>` });
      kit.L.marker(position, { icon, title: town }).on("click", () => onSelect(selected === town ? "" : town)).addTo(kit.layer);
    });
  }, [kit, counts, selected, onSelect]);

  return <div ref={box} className="map" />;
}
