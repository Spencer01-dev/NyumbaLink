import Link from "next/link";
import { Bath, BedDouble, Clock, Navigation } from "lucide-react";
import SaveHeart from "@/components/SaveHeart";

export function ago(date?: string | null) {
  if (!date) return "";
  const hours = Math.floor((Date.now() - new Date(date).getTime()) / 3600000);
  if (hours < 1) return "Just now";
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default function PropertyCard({ property: p, selected = false, onPick, distanceKm, approx = false }: {
  property: any; selected?: boolean; onPick?: () => void; distanceKm?: number; approx?: boolean;
}) {
  const cover = p.property_images?.find((x: any) => x.is_cover) || p.property_images?.[0];
  const place = [p.locations?.estate, p.locations?.town, p.locations?.county].filter((v, i, a) => v && a.indexOf(v) === i).join(", ");
  const body = <>
    <div className="photo">
      {cover?.url ? <img src={cover.url} alt={p.title} /> : <span className="muted">Photos coming soon</span>}
      {p.status === "occupied"
        ? <span className="pill" style={{ background: "#b45309" }}>Rented</span>
        : p.published_at && <span className="pill" suppressHydrationWarning><Clock size={14} />{ago(p.published_at)}</span>}
    </div>
    <div style={{ padding: 16 }}>
      <strong style={{ fontSize: 22 }}>KSh {Number(p.monthly_rent).toLocaleString("en-KE")}</strong> <small className="muted">per month</small>
      <div className="muted facts"><span><BedDouble size={16} />{p.bedrooms}</span><span><Bath size={16} />{p.bathrooms}</span><span>{p.property_categories?.name}</span></div>
      <div style={{ color: "#087f5b" }}>{p.title}</div>
      <b className="small">{place}</b>
      {p.address_description && <div className="muted small">Near: {p.address_description}</div>}
      {distanceKm != null && <div className="dist"><Navigation size={14} />{distanceKm.toFixed(1)} km away</div>}
      {approx && <div className="dist muted"><Navigation size={14} />Exact spot not set yet</div>}
    </div>
  </>;

  const wrap = { position: "relative", display: "grid" } as const;
  if (!onPick) return <div style={wrap}><Link href={`/properties/${p.id}`} className="card listing">{body}</Link><SaveHeart id={p.id} /></div>;
  return <div style={wrap}><article
    className={`card listing${selected ? " sel" : ""}`}
    role="button" tabIndex={0} aria-pressed={selected}
    onClick={onPick}
    onKeyDown={e => { if (e.key === "Enter") onPick(); }}
  >
    {body}
    <div style={{ padding: "0 16px 16px" }}>
      <Link className="btn secondary" href={`/properties/${p.id}`} onClick={e => e.stopPropagation()}>View details</Link>
    </div>
  </article><SaveHeart id={p.id} /></div>;
}
