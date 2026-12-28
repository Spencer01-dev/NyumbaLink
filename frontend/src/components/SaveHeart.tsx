"use client";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";

// Saved homes are kept in this browser; the Compare page reads the same list.
function read(): string[] {
  try { const v = JSON.parse(localStorage.getItem("saved") || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}

export default function SaveHeart({ id }: { id: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => { setOn(read().includes(id)); }, [id]);
  function toggle() {
    const list = read().filter(x => x !== id);
    if (!on) list.push(id);
    try { localStorage.setItem("saved", JSON.stringify(list)); } catch {}
    setOn(!on);
  }
  return <button type="button" onClick={toggle} aria-pressed={on} aria-label={on ? "Remove from saved homes" : "Save this home to compare"}
    style={{ position: "absolute", top: 10, right: 10, zIndex: 2, width: 36, height: 36, borderRadius: 99, border: 0, background: "#fff", boxShadow: "0 2px 8px rgba(0,0,0,.25)", cursor: "pointer", display: "grid", placeItems: "center" }}>
    <Heart size={18} color={on ? "#c92a2a" : "#10271e"} fill={on ? "#c92a2a" : "none"} />
  </button>;
}
