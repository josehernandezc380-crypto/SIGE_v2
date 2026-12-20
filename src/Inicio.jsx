import { useState, useEffect } from "react";
import { api } from "./lib.js";
import { C, Card, Loading, estadoBadge } from "./ui.jsx";

const orb = "'Orbitron',monospace";
const fmt = (d) => new Date(d + "T00:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "short" });

function Stat({ icon, label, value, color, sub, onClick }) {
  return (
    <div onClick={onClick}
      style={{ background: "rgba(255,255,255,0.03)", border: `1px solid ${color}30`, borderRadius: 14, padding: "20px 22px", position: "relative", overflow: "hidden", cursor: onClick ? "pointer" : "default", transition: "all .2s" }}
      onMouseEnter={(e) => { e.currentTarget.style.borderColor = color + "80"; e.currentTarget.style.transform = "translateY(-2px)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.borderColor = color + "30"; e.currentTarget.style.transform = "none"; }}>
      <div style={{ fontSize: 22, marginBottom: 10 }}>{icon}</div>
      <div style={{ fontFamily: orb, fontSize: 30, fontWeight: 900, color: "#fff", lineHeight: 1 }}>{value}</div>
      <div style={{ fontSize: 11, color: C.text2, marginTop: 6, letterSpacing: 1 }}>{label}</div>
      {sub && <div style={{ fontSize: 11, color, marginTop: 4, fontWeight: 600 }}>{sub}</div>}
      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg,transparent,${color},transparent)`, opacity: 0.5 }} />
    </div>
  );
}

function Periodo({ p }) {
  const start = new Date(p.fecha_inicio), end = new Date(p.fecha_fin), now = new Date();
  const pct = Math.min(Math.max(((now - start) / (end - start)) * 100, 0), 100);
  return (
    <div style={{ padding: "12px 14px", borderRadius: 10, marginBottom: 8, border: p.activo ? "1px solid rgba(30,144,255,0.5)" : `1px solid ${C.border}`, background: p.activo ? "rgba(30,144,255,0.07)" : "rgba(255,255,255,0.02)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontFamily: orb, fontSize: 12, color: p.activo ? C.blue : C.text2, fontWeight: 700 }}>Período {p.numero} — {p.año}</span>
        {p.activo && <span style={{ fontSize: 10, background: "rgba(30,144,255,0.2)", color: C.blue, borderRadius: 99, padding: "2px 8px", fontWeight: 700 }}>● ACTIVO</span>}
      </div>
      <div style={{ fontSize: 11, color: C.muted }}>{fmt(p.fecha_inicio)} → {fmt(p.fecha_fin)}</div>
      {p.activo && (<>
        <div style={{ height: 4, background: "rgba(255,255,255,0.06)", borderRadius: 99, overflow: "hidden", marginTop: 8 }}>
          <div style={{ width: `${pct}%`, height: "100%", background: "linear-gradient(90deg,#1e90ff,#ffc800)" }} />
        </div>
        <div style={{ fontSize: 10, color: C.muted, marginTop: 4 }}>{Math.round(pct)}% transcurrido</div>
      </>)}
    </div>
  );
}

export default function Inicio({ token, onNavigate }) {
  const [d, setD] = useState(null);

  useEffect(() => {
    const safe = (p) => api(p, token).catch(() => null);
    Promise.all([
      safe("/estudiantes?select=id&activo=eq.true"),
      safe("/matriculas?select=id,estado,año,created_at,estudiantes(nombre,apellido),grupos(nombre,grados(nombre))&order=created_at.desc"),
      safe("/docentes?select=id&activo=eq.true"),
      safe("/periodos?select=*&order=año.desc,numero"),
    ]).then(([est, mat, doc, per]) => setD({ est, mat, doc, per }));
  }, [token]);

  if (!d) return <Loading text="CARGANDO SISTEMA..." />;
  const { est, mat, doc, per } = d;
  const conectado = est !== null || mat !== null;
  const añoRef = per?.find((p) => p.activo)?.año ?? per?.[0]?.año ?? new Date().getFullYear();
  const periodos = (per || []).filter((p) => p.año === añoRef);
  const mAño = (mat || []).filter((m) => m.año === añoRef);
  const cuenta = (e) => mAño.filter((m) => m.estado === e).length;
  const porGrado = Array.from({ length: 11 }, (_, i) => String(i + 1)).map((g) => ({ g, n: mAño.filter((m) => m.grupos?.grados?.nombre === g && ["aprobada", "pendiente"].includes(m.estado)).length }));
  const maxG = Math.max(...porGrado.map((x) => x.n), 1);
  const estados = [["aprobada", C.green], ["pendiente", C.gold], ["rechazada", C.red], ["retirado", "rgba(255,255,255,0.35)"]];
  const maxE = Math.max(...estados.map(([e]) => cuenta(e)), 1);
  const pend = cuenta("pendiente");

  return (
    <div>
      {!conectado && <div style={{ background: "rgba(255,82,82,0.1)", border: "1px solid rgba(255,82,82,0.3)", borderRadius: 8, padding: "12px 16px", color: "#ff7070", fontSize: 13, marginBottom: 16 }}>⚠️ No se pudo leer la base de datos. Revisa tu conexión o inicia sesión de nuevo.</div>}
      <div className="stats-grid">
        <Stat icon="👨‍🎓" label="ESTUDIANTES ACTIVOS" value={est?.length ?? 0} color={C.blue} onClick={() => onNavigate("estudiantes")} />
        <Stat icon="📋" label={`MATRÍCULAS APROBADAS ${añoRef}`} value={cuenta("aprobada")} color={C.green} onClick={() => onNavigate("matriculas")} />
        <Stat icon="⏳" label="PENDIENTES POR REVISAR" value={pend} color={C.gold} sub={pend ? "Toca para revisarlas" : "Todo al día"} onClick={() => onNavigate("matriculas")} />
        <Stat icon="👩‍🏫" label="DOCENTES ACTIVOS" value={doc?.length ?? 0} color={C.purple} onClick={() => onNavigate("configuracion")} />
      </div>

      <div className="main-grid">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card title={`◈ ESTUDIANTES POR GRADO — ${añoRef}`}>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 150 }}>
              {porGrado.map(({ g, n }) => (
                <div key={g} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 4 }}>
                  <span style={{ fontSize: 10, color: n ? C.text : C.muted }}>{n}</span>
                  <div style={{ width: "100%", height: `${Math.max((n / maxG) * 100, 3)}%`, borderRadius: "4px 4px 0 0", background: n ? "linear-gradient(180deg,rgba(30,144,255,0.8),rgba(30,144,255,0.25))" : "rgba(255,255,255,0.05)" }} />
                  <span style={{ fontSize: 10, color: C.muted }}>{g}°</span>
                </div>
              ))}
            </div>
          </Card>
          <Card title="◈ MATRÍCULAS POR ESTADO">
            {estados.map(([e, color]) => (
              <div key={e} style={{ marginBottom: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 5 }}>
                  <span style={{ color: C.text2, letterSpacing: 1, textTransform: "uppercase" }}>{e}</span><span style={{ color, fontWeight: 700 }}>{cuenta(e)}</span>
                </div>
                <div style={{ height: 6, background: "rgba(255,255,255,0.06)", borderRadius: 99, overflow: "hidden" }}>
                  <div style={{ width: `${(cuenta(e) / maxE) * 100}%`, height: "100%", background: color, borderRadius: 99 }} />
                </div>
              </div>
            ))}
          </Card>
          <Card title="◉ ÚLTIMAS MATRÍCULAS">
            {(mat || []).slice(0, 6).map((m) => (
              <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 8, background: "rgba(255,255,255,0.02)", border: `1px solid ${C.border}`, marginBottom: 8 }}>
                <div style={{ flex: 1, fontSize: 13, color: C.text }}>{m.estudiantes?.nombre} {m.estudiantes?.apellido} <span style={{ color: C.muted }}>· Grado {m.grupos?.grados?.nombre}° {m.grupos?.nombre} · {m.año}</span></div>
                {estadoBadge(m.estado)}
              </div>
            ))}
            {!(mat || []).length && <div style={{ fontSize: 13, color: C.muted }}>Aún no hay matrículas registradas.</div>}
          </Card>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Card title={`◆ PERÍODOS ${añoRef}`}>
            {periodos.map((p) => <Periodo key={p.id} p={p} />)}
            {!periodos.length && <div style={{ fontSize: 13, color: C.muted }}>Sin períodos. Configúralos en <b style={{ cursor: "pointer", color: C.blue }} onClick={() => onNavigate("configuracion")}>Configuración</b>.</div>}
          </Card>
          <Card title="◎ ACCESOS RÁPIDOS">
            {[["➕", "Nueva matrícula", "matriculas", C.blue], ["👤", "Registrar estudiante", "estudiantes", C.green], ["📝", "Ingresar notas", "notas", C.purple], ["📄", "Generar boletín", "boletin", C.gold], ["⚙️", "Configuración", "configuracion", C.text2]].map(([ic, l, id, col]) => (
              <button key={id} onClick={() => onNavigate(id)} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "11px 14px", background: "rgba(255,255,255,0.02)", border: `1px solid ${C.border}`, borderRadius: 9, color: "rgba(255,255,255,0.7)", fontSize: 13, cursor: "pointer", marginBottom: 8, textAlign: "left" }}>
                <span style={{ fontSize: 17 }}>{ic}</span><span style={{ flex: 1 }}>{l}</span><span style={{ color: col }}>›</span>
              </button>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}
