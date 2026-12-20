import { useState } from "react";

export const C = {
  blue: "#1e90ff", gold: "#ffc800", green: "#00e676", purple: "#bf5fff", red: "#ff5252",
  text: "rgba(255,255,255,0.85)", text2: "rgba(255,255,255,0.45)", muted: "rgba(255,255,255,0.25)",
  border: "rgba(255,255,255,0.07)", card: "rgba(255,255,255,0.02)",
};
const orb = "'Orbitron',monospace";
const base = { width: "100%", padding: "11px 14px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(30,100,255,0.25)", borderRadius: 8, color: "white", fontSize: 13, fontFamily: "'Inter',sans-serif", outline: "none", colorScheme: "dark" };

export function Field({ label, value, onChange, type = "text", placeholder, options, disabled, ...rest }) {
  return (
    <div style={{ marginBottom: 14 }}>
      {label && <label style={{ display: "block", fontSize: 10, letterSpacing: 2, color: C.blue, fontFamily: orb, marginBottom: 6, textTransform: "uppercase" }}>{label}</label>}
      {options ? (
        <select style={{ ...base, cursor: "pointer", opacity: disabled ? 0.5 : 1 }} value={value ?? ""} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
          {options.map((o) => <option key={o.value} value={o.value} style={{ background: "#0a1628" }}>{o.label}</option>)}
        </select>
      ) : (
        <input style={{ ...base, opacity: disabled ? 0.5 : 1 }} type={type} placeholder={placeholder} value={value ?? ""} onChange={(e) => onChange(e.target.value)} disabled={disabled} {...rest} />
      )}
    </div>
  );
}

const kinds = {
  gold: { background: "linear-gradient(90deg,#e6a800,#ffc800)", color: "#0a0e1a", border: "none", fontWeight: 800 },
  blue: { background: "rgba(30,144,255,0.18)", color: "#6cb8ff", border: "1px solid rgba(30,144,255,0.5)", fontWeight: 600 },
  green: { background: "rgba(0,230,118,0.14)", color: "#00e676", border: "1px solid rgba(0,230,118,0.4)", fontWeight: 600 },
  danger: { background: "#ff5252", color: "white", border: "none", fontWeight: 700 },
  ghost: { background: "transparent", color: C.text2, border: "1px solid rgba(255,255,255,0.12)" },
};
export function Btn({ children, onClick, kind = "ghost", disabled, small, style, title }) {
  return (
    <button type="button" title={title} onClick={onClick} disabled={disabled}
      style={{ padding: small ? "6px 12px" : "10px 20px", borderRadius: 8, fontSize: small ? 12 : 13, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, fontFamily: "'Inter',sans-serif", ...kinds[kind], ...style }}>
      {children}
    </button>
  );
}

const alertColors = { error: ["255,82,82", "#ff7070"], ok: ["0,230,118", "#00e676"], warn: ["255,200,0", "#ffc800"] };
export function Alert({ kind = "error", children, onClose }) {
  const [rgb, col] = alertColors[kind];
  return (
    <div style={{ background: `rgba(${rgb},0.1)`, border: `1px solid rgba(${rgb},0.3)`, borderRadius: 8, padding: "11px 16px", color: col, fontSize: 13, marginBottom: 14, display: "flex", justifyContent: "space-between", gap: 10 }}>
      <span>{children}</span>
      {onClose && <button onClick={onClose} style={{ background: "none", border: "none", color: col, cursor: "pointer", fontSize: 16 }}>×</button>}
    </div>
  );
}

export function Modal({ title, onClose, children, width = 560 }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.72)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 16, backdropFilter: "blur(4px)" }}>
      <div style={{ width: "100%", maxWidth: width, background: "rgba(4,14,36,0.99)", border: "1px solid rgba(30,144,255,0.3)", borderRadius: 16, overflow: "hidden", boxShadow: "0 0 60px rgba(30,100,255,0.2)", maxHeight: "92vh", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: "16px 22px", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "space-between", background: "rgba(30,100,255,0.06)" }}>
          <span style={{ fontFamily: orb, fontSize: 13, fontWeight: 700, color: "white", letterSpacing: 1 }}>{title}</span>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.text2, cursor: "pointer", fontSize: 22, lineHeight: 1 }}>×</button>
        </div>
        <div style={{ padding: 22, overflowY: "auto", flex: 1 }}>{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ title, text, onCancel, onConfirm, busy, label = "Sí, continuar" }) {
  return (
    <Modal title={title} onClose={onCancel} width={440}>
      <div style={{ color: C.text, fontSize: 14, lineHeight: 1.6, marginBottom: 20 }}>{text}</div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn onClick={onCancel}>Cancelar</Btn>
        <Btn kind="danger" onClick={onConfirm} disabled={busy}>{busy ? "Procesando..." : label}</Btn>
      </div>
    </Modal>
  );
}

export function Loading({ text = "CARGANDO..." }) {
  return <div style={{ padding: 50, textAlign: "center", color: C.muted, fontFamily: orb, fontSize: 12, letterSpacing: 2 }}>{text}</div>;
}
export function Empty({ icon = "◈", text, children }) {
  return (
    <div style={{ padding: 50, textAlign: "center" }}>
      <div style={{ fontSize: 38, marginBottom: 10, opacity: 0.3 }}>{icon}</div>
      <div style={{ color: C.muted, fontFamily: orb, fontSize: 12, letterSpacing: 2, marginBottom: children ? 16 : 0 }}>{text}</div>
      {children}
    </div>
  );
}
export function PageHeader({ title, sub, right }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 22, flexWrap: "wrap", gap: 12 }}>
      <div>
        <div style={{ fontFamily: orb, fontSize: 13, color: C.blue, letterSpacing: 2, marginBottom: 4 }}>◈ {title}</div>
        {sub && <div style={{ fontSize: 13, color: C.text2 }}>{sub}</div>}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{right}</div>
    </div>
  );
}
export function Card({ title, color = C.blue, children, style }) {
  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 22, ...style }}>
      {title && <div style={{ fontFamily: orb, fontSize: 12, fontWeight: 700, color, letterSpacing: 2, marginBottom: 16 }}>{title}</div>}
      {children}
    </div>
  );
}
export function Tabs({ tabs, value, onChange }) {
  return (
    <div style={{ display: "flex", gap: 6, marginBottom: 20, flexWrap: "wrap", borderBottom: `1px solid ${C.border}`, paddingBottom: 12 }}>
      {tabs.map((t) => (
        <button key={t.id} onClick={() => onChange(t.id)} style={{ padding: "9px 16px", borderRadius: 8, cursor: "pointer", fontSize: 13, fontFamily: "'Inter',sans-serif", background: value === t.id ? "rgba(30,144,255,0.2)" : "transparent", border: value === t.id ? "1px solid rgba(30,144,255,0.5)" : "1px solid transparent", color: value === t.id ? "white" : C.text2 }}>{t.label}</button>
      ))}
    </div>
  );
}
export function Select({ value, onChange, children, style }) {
  return <select className="filter-select" value={value} onChange={(e) => onChange(e.target.value)} style={style}>{children}</select>;
}

const badgeMap = {
  aprobada: ["rgba(0,230,118,0.12)", "#00e676", "Aprobada"], pendiente: ["rgba(255,200,0,0.12)", "#ffc800", "Pendiente"],
  rechazada: ["rgba(255,82,82,0.12)", "#ff5252", "Rechazada"], retirado: ["rgba(255,255,255,0.06)", "rgba(255,255,255,0.4)", "Retirado"],
};
export function estadoBadge(estado) {
  const [bg, color, label] = badgeMap[estado] || badgeMap.pendiente;
  return <span style={{ background: bg, color, borderRadius: 99, padding: "3px 10px", fontSize: 11, fontWeight: 700 }}>{label}</span>;
}
export function useToast() {
  const [t, setT] = useState(null);
  const show = (kind, text) => { setT({ kind, text }); if (kind === "ok") setTimeout(() => setT(null), 3500); };
  const view = t ? <Alert kind={t.kind} onClose={() => setT(null)}>{t.text}</Alert> : null;
  return [view, show];
}

export function UIStyles() {
  return (
    <style>{`
      .tbl { width: 100%; border-collapse: collapse; }
      .tbl th { text-align: left; padding: 12px 16px; font-family: 'Orbitron',monospace; font-size: 10px; letter-spacing: 2px; color: rgba(30,144,255,0.75); border-bottom: 1px solid rgba(255,255,255,0.07); background: rgba(30,100,255,0.05); white-space: nowrap; }
      .tbl td { padding: 12px 16px; border-bottom: 1px solid rgba(255,255,255,0.04); font-size: 13px; color: rgba(255,255,255,0.75); vertical-align: middle; }
      .tbl tr.hov:hover td { background: rgba(30,144,255,0.05); }
      .filter-select, .search-input { background: rgba(255,255,255,0.04); border: 1px solid rgba(30,100,255,0.25); border-radius: 9px; padding: 10px 14px; color: rgba(255,255,255,0.8); font-size: 13px; font-family: 'Inter',sans-serif; outline: none; color-scheme: dark; }
      .filter-select { cursor: pointer; } .filter-select option { background: #0a1628; }
      .search-input { width: 260px; max-width: 100%; } .search-input::placeholder { color: rgba(255,255,255,0.25); }
      .stats-grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 16px; margin-bottom: 20px; }
      .main-grid { display: grid; grid-template-columns: 1fr 340px; gap: 16px; }
      .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
      @media(max-width:1000px){ .main-grid { grid-template-columns: 1fr; } }
      @media(max-width:900px){ .stats-grid { grid-template-columns: repeat(2,1fr); } }
      @media(max-width:560px){ .two-col { grid-template-columns: 1fr; } .stats-grid { gap: 10px; } }
      .tscroll { overflow-x: auto; }
    `}</style>
  );
}
