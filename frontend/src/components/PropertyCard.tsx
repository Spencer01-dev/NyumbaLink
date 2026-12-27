import Link from "next/link";
import { Bath, BedDouble, Clock } from "lucide-react";

export function ago(date?: string | null) {
  if (!date) return "";
  const hours = Math.floor((Date.now() - new Date(date).getTime()) / 3600000);
  if (hours < 1) return "Just now";
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default function PropertyCard({ property: p }: { property: any }) {
  const cover = p.property_images?.find((x: any) => x.is_cover) || p.property_images?.[0];
  return <Link href={`/properties/${p.id}`} className="card listing">
    <div className="photo">
      {cover?.url ? <img src={cover.url} alt={p.title} /> : <span className="muted">Photos coming soon</span>}
      {p.published_at && <span className="pill" suppressHydrationWarning><Clock size={14} />{ago(p.published_at)}</span>}
    </div>
    <div style={{ padding: 16 }}>
      <strong style={{ fontSize: 22 }}>KSh {Number(p.monthly_rent).toLocaleString("en-KE")}</strong> <small className="muted">per month</small>
      <div className="muted facts"><span><BedDouble size={16} />{p.bedrooms}</span><span><Bath size={16} />{p.bathrooms}</span><span>{p.property_categories?.name}</span></div>
      <div style={{ color: "#087f5b" }}>{p.title}</div>
      <b className="small">{[p.locations?.estate, p.locations?.town, p.locations?.county].filter((v, i, a) => v && a.indexOf(v) === i).join(", ")}</b>
    </div>
  </Link>;
}
