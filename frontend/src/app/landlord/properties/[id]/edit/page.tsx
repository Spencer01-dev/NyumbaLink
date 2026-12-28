"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { accessToken, authed, ksh } from "@/lib/authed";
import { Badge } from "@/components/DashboardShell";

const MAX_PHOTOS = 8;
const LIVE = ["published", "occupied"];

export default function EditProperty() {
  const { id } = useParams<{ id: string }>();
  const [p, setP] = useState<any>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [locations, setLocations] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const api = process.env.NEXT_PUBLIC_API_URL;

  function explain(e: unknown) {
    const m = e instanceof Error ? e.message : "Something went wrong";
    return m === "SIGNED_OUT" ? "Please sign in as a landlord to edit this property." : m;
  }

  async function load() {
    try {
      const data = await authed<any>("/landlord/overview");
      const found = (data.properties || []).find((x: any) => x.id === id);
      if (!found) { setStatus("Property not found."); return; }
      setP(found);
      setForm({
        address_description: found.address_description || "", title: found.title, house_number: found.house_number || "", description: found.description, monthly_rent: String(found.monthly_rent),
        deposit_amount: found.deposit_amount == null ? "" : String(found.deposit_amount),
        bedrooms: String(found.bedrooms), bathrooms: String(found.bathrooms),
        location_id: found.location_id, category_id: found.category_id,
        latitude: found.latitude == null ? "" : String(found.latitude),
        longitude: found.longitude == null ? "" : String(found.longitude),
      });
    } catch (e) { setStatus(explain(e)); }
  }

  useEffect(() => {
    load();
    (async () => {
      if (!supabase) return;
      const [l, c] = await Promise.all([
        supabase.from("locations").select("id,county,town,estate").order("town"),
        supabase.from("property_categories").select("id,name").order("name"),
      ]);
      setLocations(l.data || []); setCategories(c.data || []);
    })();
  }, [id]);

  const set = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setStatus("Saving…");
    try {
      await authed(`/properties/${id}`, "PATCH", {
        address_description: form.address_description.trim() || null, title: form.title, house_number: form.house_number.trim() || null, description: form.description,
        monthly_rent: Number(form.monthly_rent),
        deposit_amount: form.deposit_amount ? Number(form.deposit_amount) : null,
        bedrooms: Number(form.bedrooms), bathrooms: Number(form.bathrooms),
        location_id: form.location_id, category_id: form.category_id,
        latitude: form.latitude ? Number(form.latitude) : null,
        longitude: form.longitude ? Number(form.longitude) : null,
      });
      await load();
      setStatus(LIVE.includes(p?.status) ? "Saved. Changes are live for tenants now." : "Saved.");
    } catch (err) { setStatus(explain(err)); }
    finally { setBusy(false); }
  }

  async function addPhotos(files: FileList | null) {
    if (!files || !files.length) return;
    const list = Array.from(files);
    const existing = (p?.property_images || []).length;
    if (existing + list.length > MAX_PHOTOS) { setStatus(`A property can have at most ${MAX_PHOTOS} photos. Remove some first.`); return; }
    setBusy(true);
    const token = await accessToken();
    for (const [i, file] of list.entries()) {
      setStatus(`Uploading photo ${i + 1} of ${list.length}…`);
      try {
        const r = await fetch(`${api}/properties/${id}/images`, {
          method: "POST", headers: { "Content-Type": file.type, Authorization: `Bearer ${token}` }, body: file,
        });
        if (!r.ok) {
          const b = await r.json().catch(() => ({}));
          setStatus(`${file.name}: ${typeof b.detail === "string" ? b.detail : "upload failed"}`);
          break;
        }
      } catch { setStatus(`${file.name}: connection failed`); break; }
    }
    await load();
    setBusy(false);
  }

  async function photo(imageId: string, action: "cover" | "delete") {
    setBusy(true);
    try {
      if (action === "cover") await authed(`/properties/${id}/images/${imageId}/cover`, "PATCH");
      else await authed(`/properties/${id}/images/${imageId}`, "DELETE");
      await load();
      setStatus(action === "cover" ? "Cover photo updated." : "Photo removed.");
    } catch (err) {
      setStatus(explain(err));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    finally { setBusy(false); }
  }

  async function availability(next: "published" | "occupied") {
    setBusy(true);
    try {
      await authed(`/properties/${id}/availability`, "PATCH", { status: next });
      setStatus(next === "occupied"
        ? "Marked as rented. Tenants no longer see this house."
        : "Marked as vacant. Tenants can see and contact you about it again.");
      await load();
    } catch (err) { setStatus(explain(err)); }
    finally { setBusy(false); }
  }

  if (!p) return <main className="container" style={{ padding: "40px 0" }}>
    <p className="muted">{status || "Loading…"}</p>
  </main>;

  const photos: any[] = p.property_images || [];
  const live = LIVE.includes(p.status);

  return <main className="container" style={{ padding: "30px 0", maxWidth: 900 }}>
    <Link href="/landlord/dashboard" className="muted small">← Back to properties</Link>
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", margin: "8px 0 18px" }}>
      <h1 className="page-title" style={{ margin: 0 }}>{p.title}</h1><Badge status={p.status} />
      <span className="muted small">{p.property_code}</span>
    </div>
    {status && <p role="status" className="card" style={{ padding: 14 }}>{status}</p>}

    <section className="card" style={{ padding: 20, marginTop: 16 }}>
      <h2 style={{ marginTop: 0 }}>Availability</h2>
      {live ? <>
        <p className="muted small" style={{ marginTop: 0 }}>
          {p.status === "published" ? "This house is vacant and listed for tenants." : "This house is rented and hidden from tenants."}
        </p>
        {p.status === "published"
          ? <button className="btn" disabled={busy} onClick={() => availability("occupied")}>Mark as rented</button>
          : <button className="btn" disabled={busy} onClick={() => availability("published")}>Mark as vacant and list again</button>}
      </> : <p className="muted small" style={{ margin: 0 }}>
        This listing is {p.status}. It can be marked vacant or rented once the administrator has approved it.
      </p>}
    </section>

    <section className="card" style={{ padding: 20, marginTop: 16 }}>
      <h2 style={{ marginTop: 0 }}>Photos</h2>
      <div className="grid">
        {photos.map(ph => <div key={ph.storage_path} className="card" style={{ overflow: "hidden" }}>
          <div className="photo" style={{ height: 150 }}>{ph.url ? <img src={ph.url} alt="" /> : <span className="muted">No preview</span>}</div>
          <div style={{ padding: 10, display: "flex", gap: 6, flexWrap: "wrap" }}>
            {ph.is_cover
              ? <span className="badge published">Cover</span>
              : <button className="btn secondary mini" disabled={busy} onClick={() => photo(ph.id, "cover")}>Make cover</button>}
            <button className="btn secondary mini" disabled={busy} onClick={() => photo(ph.id, "delete")}>Remove</button>
          </div>
        </div>)}
      </div>
      {!photos.length && <p className="muted small">No photos yet.</p>}
      <div style={{ marginTop: 14 }}>
        <label htmlFor="add-photos">Add photos ({photos.length} of {MAX_PHOTOS})</label>
        <input id="add-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy || photos.length >= MAX_PHOTOS}
          onChange={e => { addPhotos(e.target.files); e.target.value = ""; }} />
      </div>
    </section>

    <form className="card" onSubmit={saveDetails} style={{ padding: 20, marginTop: 16, display: "grid", gap: 14 }}>
      <h2 style={{ margin: 0 }}>Details</h2>
      <div><label htmlFor="title">Rental / plot name</label><input id="title" name="title" required minLength={5} value={form.title || ""} onChange={set} /></div>
      <div><label htmlFor="house_number">Vacant house numbers (separate with commas)</label><input id="house_number" name="house_number" required maxLength={300} placeholder="e.g. A1, B4, C2" value={form.house_number || ""} onChange={set} /></div>
      <div><label htmlFor="address_description">Nearby landmarks (school, church, market, etc.)</label><input id="address_description" name="address_description" maxLength={300} placeholder="e.g. Behind the market, next to the church" value={form.address_description || ""} onChange={set}/></div>
      <div><label htmlFor="description">Description</label><textarea id="description" name="description" required minLength={20} rows={5} value={form.description || ""} onChange={set} /></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div><label htmlFor="monthly_rent">Monthly rent (KES)</label><input id="monthly_rent" name="monthly_rent" type="number" min="1" required value={form.monthly_rent || ""} onChange={set} /></div>
        <div><label htmlFor="deposit_amount">Deposit (KES)</label><input id="deposit_amount" name="deposit_amount" type="number" min="0" value={form.deposit_amount || ""} onChange={set} /></div>
        <div><label htmlFor="bedrooms">Bedrooms</label><input id="bedrooms" name="bedrooms" type="number" min="0" value={form.bedrooms || ""} onChange={set} /></div>
        <div><label htmlFor="bathrooms">Bathrooms</label><input id="bathrooms" name="bathrooms" type="number" min="0" value={form.bathrooms || ""} onChange={set} /></div>
      </div>
      <div><label htmlFor="location_id">Location</label><select id="location_id" name="location_id" required value={form.location_id || ""} onChange={set}>
        {locations.map(l => <option key={l.id} value={l.id}>{[...new Set([l.estate, l.town, l.county].filter(Boolean))].join(", ")}</option>)}
      </select></div>
      <div><label htmlFor="category_id">Property type</label><select id="category_id" name="category_id" required value={form.category_id || ""} onChange={set}>
        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div><label htmlFor="latitude">Latitude</label><input id="latitude" name="latitude" type="number" step="any" value={form.latitude || ""} onChange={set} /></div>
        <div><label htmlFor="longitude">Longitude</label><input id="longitude" name="longitude" type="number" step="any" value={form.longitude || ""} onChange={set} /></div>
      </div>
      <p className="muted small" style={{ margin: 0 }}>To update the exact spot while you are at the house, use the button on your properties page.</p>
      <button className="btn" disabled={busy}>{busy ? "Please wait…" : "Save changes"}</button>
    </form>
    <p className="muted small">Current rent: {ksh(p.monthly_rent)} per month</p>
  </main>;
}
