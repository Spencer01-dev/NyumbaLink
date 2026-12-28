import { api } from "@/lib/api";
import InquiryForm from "@/components/InquiryForm";
import PayRent from "@/components/PayRent";

export default async function PropertyDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let p: any = null;
  try { p = await api<any>(`/properties/${id}`); } catch {}
  if (!p) return <main className="container" style={{ padding: "60px 0" }}><h1>Property not found</h1><p className="muted">This listing may have been removed or is not available.</p></main>;
  const images = (p.property_images || []).filter((i: any) => i.url);
  const hasPin = p.latitude != null && p.longitude != null;
  return <main className="container" style={{ padding: "35px 0" }}>
    <span className="muted">{p.property_code}</span><h1 style={{ fontSize: 34, margin: "6px 0" }}>{p.title}</h1>{p.house_number && <p><b>Vacant houses:</b> {p.house_number}</p>}
    <p className="muted">{p.locations?.estate}, {p.locations?.town}, {p.locations?.county}</p>
    {p.address_description && <p><b>Nearby landmarks:</b> {p.address_description}</p>}
    {images.length > 0 && <div className="grid">{images.map((i: any) => <div className="photo card" key={i.url}><img src={i.url} alt={p.title} /></div>)}</div>}
    <div className="split">
      <div className="card" style={{ padding: 24 }}>
        <strong style={{ fontSize: 28, color: "#087f5b" }}>KSh {Number(p.monthly_rent).toLocaleString("en-KE")} / month</strong>
        <p style={{ whiteSpace: "pre-line" }}>{p.description}</p>
        <p className="muted">{p.bedrooms} bedrooms · {p.bathrooms} bathrooms{p.deposit_amount ? ` · Deposit KSh ${Number(p.deposit_amount).toLocaleString("en-KE")}` : ""}</p>
        {hasPin && <a className="btn secondary" target="_blank" rel="noreferrer"
          href={`https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`}>Get directions</a>}
      </div>
      <div style={{ display: "grid", gap: 16, alignContent: "start" }}>
        {p.status === "occupied"
          ? <div className="card" style={{ padding: 20 }}><b>This house has been rented.</b><p className="muted small" style={{ margin: "6px 0 0" }}>Browse other listings in the area.</p></div>
          : <>
              <PayRent propertyId={p.id} monthlyRent={Number(p.monthly_rent)} deposit={p.deposit_amount ? Number(p.deposit_amount) : null} />
              <InquiryForm propertyId={p.id} />
            </>}
      </div>
    </div>
  </main>;
}
