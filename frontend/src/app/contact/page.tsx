export default function Contact() {
  return <main className="container" style={{ padding: "55px 0", maxWidth: 560 }}>
    <h1>Contact NyumbaLink</h1>
    <p className="muted">Questions about a house, a payment or your account? Get in touch.</p>
    <div className="card" style={{ padding: 24, display: "grid", gap: 14 }}>
      <div><b>Email</b><br /><a href="mailto:picnictechnologies2@gmail.com">picnictechnologies2@gmail.com</a></div>
      <div><b>Phone</b><br /><a href="tel:+254706656544">0706 656 544</a></div>
      <div><b>WhatsApp</b><br /><a href="https://wa.me/254706656544" target="_blank" rel="noreferrer">Message us on WhatsApp</a></div>
    </div>
  </main>;
}
