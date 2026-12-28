"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

// A password box with an eye button to show or hide what is typed.
export default function PasswordInput(props: Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [show, setShow] = useState(false);
  return <div style={{ position: "relative" }}>
    <input {...props} type={show ? "text" : "password"} style={{ width: "100%", paddingRight: 44, ...props.style }} />
    <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}
      style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", background: "none", border: 0, cursor: "pointer", padding: 6, display: "flex", color: "#4b5f57" }}>
      {show ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  </div>;
}
