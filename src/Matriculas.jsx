import { useState, useEffect } from "react";
import { api, uploadFile, signedUrl, cmpGrupo, labelGrupo, msgErr } from "./lib.js";
import { C, Field, Modal, Btn, Alert, Loading, Empty, PageHeader, estadoBadge, useToast } from "./ui.jsx";

const TIPOS_DOC = ["Registro civil / documento de identidad", "Foto 3x4", "Certificado de notas anterior", "Carné EPS / SISBÉN", "Comprobante de seguro estudiantil", "Otro"];
const MAX_MB = 5;
const safeName = (n) => n.replace(/[^a-zA-Z0-9._-]/g, "_");
const errArchivo = (f) => !f ? null : f.size > MAX_MB * 1024 * 1024 ? `"${f.name}" supera ${MAX_MB} MB.` : !/\.(pdf|jpe?g|png)$/i.test(f.name) ? `"${f.name}" debe ser PDF, JPG o PNG.` : null;

async function subirDocumento(token, matId, tipo, file) {
  const path = `${matId}/${Date.now()}-${safeName(file.name)}`;
  await uploadFile(token, path, file);
  await api("/documentos_matricula", token, { method: "POST", body: JSON.stringify({ matricula_id: matId, nombre: tipo, url: path }) });
}
const seguroInfo = (m) => {
  if (!m.seguro_estudiantil) return ["Sin seguro", C.muted];
  if (m.seguro_vigencia && new Date(m.seguro_vigencia + "T23:59:59") < new Date()) return ["Vencido", C.red];
  return ["Vigente", C.green];
};
const dash = (v) => (v === "" ? null : v);

// ─────────── Asistente de nueva matrícula (3 pasos) ───────────
function Wizard({ token, grupos, añoDefault, onDone, onCancel }) {
  const [step, setStep] = useState(1);
  const [modo, setModo] = useState("existente");
  const [lista, setLista] = useState([]);
  const [q, setQ] = useState("");
  const [estSel, setEstSel] = useState(null);
  const [nuevo, setNuevo] = useState({ nombre: "", apellido: "", tipo_documento: "TI", numero_documento: "", fecha_nacimiento: "", genero: "", direccion: "", nombre_acudiente: "", telefono_acudiente: "" });
  const [datos, setDatos] = useState({ año: String(añoDefault), grupo_id: "", observaciones: "", seguro: false, aseguradora: "", poliza: "", vigencia: "" });
  const [archivos, setArchivos] = useState({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/estudiantes?select=id,nombre,apellido,tipo_documento,numero_documento&activo=eq.true&order=apellido", token).then(setLista).catch(() => setErr("No se pudo cargar la lista de estudiantes."));
  }, [token]);

  const setN = (k) => (v) => setNuevo((f) => ({ ...f, [k]: v }));
  const setD = (k) => (v) => setDatos((f) => ({ ...f, [k]: v }));
  const años = [...new Set(grupos.map((g) => g.año))].sort((a, b) => b - a);
  const gruposAño = grupos.filter((g) => String(g.año) === datos.año).sort(cmpGrupo);
  const filtrada = lista.filter((e) => { const s = q.toLowerCase(); return !s || `${e.nombre} ${e.apellido} ${e.numero_documento}`.toLowerCase().includes(s); }).slice(0, 8);

  const siguiente = () => {
    setErr("");
    if (step === 1) {
      if (modo === "existente" && !estSel) return setErr("Selecciona un estudiante de la lista.");
      if (modo === "nuevo" && (!nuevo.nombre.trim() || !nuevo.apellido.trim() || !nuevo.numero_documento.trim())) return setErr("Nombre, apellido y documento son obligatorios.");
    }
    if (step === 2) {
      if (!datos.grupo_id) return setErr("Selecciona el grado y grupo.");
      if (datos.seguro && !datos.vigencia) return setErr("Indica hasta cuándo está vigente el seguro.");
    }
    setStep(step + 1);
  };

  const elegirArchivo = (tipo, f) => {
    const e = errArchivo(f);
    if (e) return setErr(e);
    setErr(""); setArchivos((a) => ({ ...a, [tipo]: f }));
  };

  const crear = async () => {
    setBusy(true); setErr("");
    let estId = estSel?.id;
    try {
      if (modo === "nuevo") {
        const limpio = Object.fromEntries(Object.entries(nuevo).map(([k, v]) => [k, dash(typeof v === "string" ? v.trim() : v)]));
        const c = await api("/estudiantes", token, { method: "POST", body: JSON.stringify({ ...limpio, activo: true }) });
        estId = c[0].id;
      }
    } catch (e) {
      setBusy(false);
      return setErr(e.code === "23505" ? "Ya existe un estudiante con ese documento. Vuelve al paso 1 y búscalo en «Ya registrado»." : msgErr(e));
    }
    let mat;
    try {
      const r = await api("/matriculas", token, { method: "POST", body: JSON.stringify({
        estudiante_id: estId, grupo_id: datos.grupo_id, año: Number(datos.año), estado: "pendiente", observaciones: dash(datos.observaciones),
        seguro_estudiantil: datos.seguro, seguro_aseguradora: datos.seguro ? dash(datos.aseguradora) : null, seguro_poliza: datos.seguro ? dash(datos.poliza) : null, seguro_vigencia: datos.seguro ? dash(datos.vigencia) : null,
      }) });
      mat = r[0];
    } catch (e) {
      setBusy(false);
      if (modo === "nuevo") { setModo("existente"); setEstSel({ id: estId, nombre: nuevo.nombre, apellido: nuevo.apellido, tipo_documento: nuevo.tipo_documento, numero_documento: nuevo.numero_documento }); }
      return setErr(e.code === "23505" ? "Este estudiante ya tiene una matrícula en ese año." : msgErr(e));
    }
    const fallos = [];
    for (const [tipo, f] of Object.entries(archivos)) {
      try { await subirDocumento(token, mat.id, tipo, f); } catch (e) { fallos.push(`${tipo}: ${e.message}`); }
    }
    setBusy(false);
    onDone(fallos.length ? { kind: "warn", text: `Matrícula creada, pero no se pudieron subir: ${fallos.join(" · ")}. Súbelos desde el detalle de la matrícula.` } : { kind: "ok", text: "Matrícula registrada correctamente (estado: pendiente)." });
  };

  const pasos = ["Estudiante", "Matrícula y seguro", "Documentos"];
  return (
    <Modal title="➕ NUEVA MATRÍCULA" onClose={onCancel} width={660}>
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        {pasos.map((p, i) => (
          <div key={p} style={{ flex: 1, textAlign: "center", padding: "8px 4px", borderRadius: 8, fontSize: 11, letterSpacing: 1, background: step === i + 1 ? "rgba(255,200,0,0.15)" : "rgba(255,255,255,0.03)", border: step === i + 1 ? "1px solid rgba(255,200,0,0.5)" : `1px solid ${C.border}`, color: step === i + 1 ? C.gold : step > i + 1 ? C.green : C.muted }}>
            {step > i + 1 ? "✓" : i + 1}. {p}
          </div>
        ))}
      </div>
      {err && <Alert onClose={() => setErr("")}>{err}</Alert>}

      {step === 1 && (<div>
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <Btn kind={modo === "existente" ? "blue" : "ghost"} onClick={() => setModo("existente")}>Ya registrado</Btn>
          <Btn kind={modo === "nuevo" ? "blue" : "ghost"} onClick={() => setModo("nuevo")}>Estudiante nuevo</Btn>
        </div>
        {modo === "existente" ? (<div>
          <Field label="Buscar por nombre o documento" value={q} onChange={setQ} placeholder="Escribe para buscar..." />
          {filtrada.map((e) => (
            <div key={e.id} onClick={() => setEstSel(e)} style={{ padding: "10px 14px", marginBottom: 6, borderRadius: 8, cursor: "pointer", border: estSel?.id === e.id ? "1px solid #1e90ff" : `1px solid ${C.border}`, background: estSel?.id === e.id ? "rgba(30,144,255,0.12)" : "rgba(255,255,255,0.02)", color: C.text, fontSize: 13 }}>
              {e.nombre} {e.apellido} <span style={{ color: C.muted }}>· {e.tipo_documento} {e.numero_documento}</span>
            </div>
          ))}
          {!filtrada.length && <div style={{ fontSize: 13, color: C.muted }}>Sin resultados. Usa «Estudiante nuevo».</div>}
        </div>) : (<div>
          <div className="two-col">
            <Field label="Nombre" value={nuevo.nombre} onChange={setN("nombre")} />
            <Field label="Apellido" value={nuevo.apellido} onChange={setN("apellido")} />
            <Field label="Tipo de documento" value={nuevo.tipo_documento} onChange={setN("tipo_documento")} options={[{ value: "TI", label: "Tarjeta de identidad" }, { value: "CC", label: "Cédula de ciudadanía" }, { value: "CE", label: "Cédula de extranjería" }, { value: "RC", label: "Registro civil" }]} />
            <Field label="Número de documento" value={nuevo.numero_documento} onChange={setN("numero_documento")} />
            <Field label="Fecha de nacimiento" type="date" value={nuevo.fecha_nacimiento} onChange={setN("fecha_nacimiento")} />
            <Field label="Género" value={nuevo.genero} onChange={setN("genero")} options={[{ value: "", label: "— Seleccionar —" }, { value: "masculino", label: "Masculino" }, { value: "femenino", label: "Femenino" }, { value: "otro", label: "Otro" }]} />
            <Field label="Acudiente" value={nuevo.nombre_acudiente} onChange={setN("nombre_acudiente")} />
            <Field label="Teléfono del acudiente" value={nuevo.telefono_acudiente} onChange={setN("telefono_acudiente")} />
          </div>
          <Field label="Dirección" value={nuevo.direccion} onChange={setN("direccion")} />
        </div>)}
      </div>)}

      {step === 2 && (<div>
        {!grupos.length && <Alert kind="warn">No hay grupos creados. Créalos en Configuración → Grupos.</Alert>}
        <div className="two-col">
          <Field label="Año lectivo" value={datos.año} onChange={(v) => setDatos((d) => ({ ...d, año: v, grupo_id: "" }))} options={años.map((a) => ({ value: String(a), label: String(a) }))} />
          <Field label="Grado y grupo" value={datos.grupo_id} onChange={setD("grupo_id")} options={[{ value: "", label: "— Seleccionar —" }, ...gruposAño.map((g) => ({ value: g.id, label: labelGrupo(g) }))]} />
        </div>
        <Field label="Observaciones" value={datos.observaciones} onChange={setD("observaciones")} placeholder="Opcional" />
        <div style={{ marginTop: 8, padding: 16, borderRadius: 10, border: "1px solid rgba(255,200,0,0.25)", background: "rgba(255,200,0,0.04)" }}>
          <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", color: C.gold, fontFamily: "'Orbitron',monospace", fontSize: 11, letterSpacing: 2 }}>
            <input type="checkbox" checked={datos.seguro} onChange={(e) => setD("seguro")(e.target.checked)} style={{ accentColor: "#ffc800" }} /> 🛡️ SEGURO ESTUDIANTIL
          </label>
          {datos.seguro && (<div className="two-col" style={{ marginTop: 14 }}>
            <Field label="Aseguradora" value={datos.aseguradora} onChange={setD("aseguradora")} />
            <Field label="N.º de póliza" value={datos.poliza} onChange={setD("poliza")} />
            <Field label="Vigente hasta" type="date" value={datos.vigencia} onChange={setD("vigencia")} />
          </div>)}
        </div>
      </div>)}

      {step === 3 && (<div>
        <div style={{ fontSize: 12, color: C.text2, marginBottom: 14 }}>Opcional. PDF, JPG o PNG de máximo {MAX_MB} MB cada uno. También puedes subirlos después.</div>
        {TIPOS_DOC.map((t) => (
          <div key={t} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", marginBottom: 8, borderRadius: 8, border: `1px solid ${C.border}`, background: "rgba(255,255,255,0.02)", flexWrap: "wrap" }}>
            <span style={{ flex: 1, minWidth: 180, fontSize: 13, color: C.text }}>{archivos[t] ? "✅ " : "📎 "}{t}</span>
            <span style={{ fontSize: 11, color: C.muted, maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{archivos[t]?.name}</span>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => elegirArchivo(t, e.target.files[0])} style={{ fontSize: 11, color: C.text2, maxWidth: 210 }} />
          </div>
        ))}
      </div>)}

      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 18 }}>
        <Btn onClick={step === 1 ? onCancel : () => { setErr(""); setStep(step - 1); }} disabled={busy}>{step === 1 ? "Cancelar" : "← Atrás"}</Btn>
        {step < 3 ? <Btn kind="gold" onClick={siguiente}>Siguiente →</Btn> : <Btn kind="gold" onClick={crear} disabled={busy}>{busy ? "Guardando..." : "Crear matrícula"}</Btn>}
      </div>
    </Modal>
  );
}

// ─────────── Detalle de una matrícula ───────────
function Detalle({ token, m, onClose, onChanged }) {
  const [estado, setEstado] = useState(m.estado);
  const [docs, setDocs] = useState(null);
  const [tipo, setTipo] = useState(TIPOS_DOC[0]);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [seg, segColor] = seguroInfo(m);

  const cargarDocs = () => api(`/documentos_matricula?matricula_id=eq.${m.id}&order=created_at`, token).then(setDocs).catch(() => setDocs([]));
  useEffect(() => { cargarDocs(); }, []); // eslint-disable-line

  const cambiarEstado = async (nuevo) => {
    setBusy(true); setErr("");
    try { await api(`/matriculas?id=eq.${m.id}`, token, { method: "PATCH", body: JSON.stringify({ estado: nuevo }) }); setEstado(nuevo); onChanged(); }
    catch (e) { setErr(msgErr(e)); }
    setBusy(false);
  };
  const subir = async () => {
    const e = errArchivo(file);
    if (!file) return setErr("Selecciona un archivo.");
    if (e) return setErr(e);
    setBusy(true); setErr("");
    try { await subirDocumento(token, m.id, tipo, file); setFile(null); await cargarDocs(); } catch (x) { setErr(msgErr(x)); }
    setBusy(false);
  };
  const ver = async (d) => {
    const w = window.open("", "_blank");
    try { const u = await signedUrl(token, d.url); if (w) w.location = u; } catch (x) { if (w) w.close(); setErr(x.message); }
  };
  const Row = ({ l, v }) => (<div style={{ display: "flex", gap: 12, marginBottom: 8 }}><span style={{ fontSize: 11, color: C.muted, letterSpacing: 1, minWidth: 110, textTransform: "uppercase" }}>{l}</span><span style={{ fontSize: 13, color: C.text }}>{v || "—"}</span></div>);

  return (
    <Modal title="◉ DETALLE DE MATRÍCULA" onClose={onClose} width={640}>
      {err && <Alert onClose={() => setErr("")}>{err}</Alert>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexWrap: "wrap", gap: 8 }}>
        <div>
          <div style={{ fontFamily: "'Orbitron',monospace", fontSize: 16, color: "white", fontWeight: 900 }}>{m.estudiantes?.nombre} {m.estudiantes?.apellido}</div>
          <div style={{ fontSize: 12, color: C.muted, marginTop: 3 }}>Documento {m.estudiantes?.numero_documento}</div>
        </div>
        {estadoBadge(estado)}
      </div>
      <Row l="Grado y grupo" v={m.grupos ? labelGrupo(m.grupos) : null} />
      <Row l="Año" v={m.año} />
      <Row l="Fecha" v={m.fecha_matricula && new Date(m.fecha_matricula + "T00:00:00").toLocaleDateString("es-CO")} />
      <Row l="Observaciones" v={m.observaciones} />
      <Row l="Seguro" v={<span style={{ color: segColor, fontWeight: 700 }}>{seg}{m.seguro_estudiantil && ` · ${m.seguro_aseguradora || "s/aseguradora"} · póliza ${m.seguro_poliza || "s/n"}${m.seguro_vigencia ? ` · hasta ${new Date(m.seguro_vigencia + "T00:00:00").toLocaleDateString("es-CO")}` : ""}`}</span>} />

      <div style={{ margin: "18px 0 10px", fontFamily: "'Orbitron',monospace", fontSize: 11, color: C.blue, letterSpacing: 2 }}>◈ CAMBIAR ESTADO</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Btn small kind="green" disabled={busy || estado === "aprobada"} onClick={() => cambiarEstado("aprobada")}>✓ Aprobar</Btn>
        <Btn small kind="ghost" disabled={busy || estado === "pendiente"} onClick={() => cambiarEstado("pendiente")}>Pendiente</Btn>
        <Btn small kind="danger" disabled={busy || estado === "rechazada"} onClick={() => cambiarEstado("rechazada")}>Rechazar</Btn>
        <Btn small kind="ghost" disabled={busy || estado === "retirado"} onClick={() => cambiarEstado("retirado")}>Retirado</Btn>
      </div>

      <div style={{ margin: "20px 0 10px", fontFamily: "'Orbitron',monospace", fontSize: 11, color: C.blue, letterSpacing: 2 }}>◈ DOCUMENTOS</div>
      {docs === null ? <div style={{ color: C.muted, fontSize: 13 }}>Cargando...</div> : docs.length === 0 ? <div style={{ color: C.muted, fontSize: 13, marginBottom: 10 }}>Sin documentos adjuntos.</div> : docs.map((d) => (
        <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 12px", marginBottom: 6, borderRadius: 8, border: `1px solid ${C.border}`, background: "rgba(255,255,255,0.02)", fontSize: 13, color: C.text }}>
          <span>📎 {d.nombre}</span><Btn small kind="blue" onClick={() => ver(d)}>Ver</Btn>
        </div>
      ))}
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap", marginTop: 10 }}>
        <div style={{ flex: 1, minWidth: 200 }}><Field label="Agregar documento" value={tipo} onChange={setTipo} options={TIPOS_DOC.map((t) => ({ value: t, label: t }))} /></div>
        <div style={{ marginBottom: 14 }}><input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files[0] || null)} style={{ fontSize: 11, color: C.text2, maxWidth: 200 }} /></div>
        <div style={{ marginBottom: 14 }}><Btn kind="blue" onClick={subir} disabled={busy}>Subir</Btn></div>
      </div>
    </Modal>
  );
}

// ─────────── Módulo principal ───────────
export default function Matriculas({ token }) {
  const [mats, setMats] = useState(null);
  const [grupos, setGrupos] = useState([]);
  const [año, setAño] = useState("");
  const [estado, setEstado] = useState("");
  const [grado, setGrado] = useState("");
  const [q, setQ] = useState("");
  const [wizard, setWizard] = useState(false);
  const [det, setDet] = useState(null);
  const [toast, show] = useToast();

  const cargar = async () => {
    try {
      const [m, g] = await Promise.all([
        api("/matriculas?select=*,estudiantes(id,nombre,apellido,numero_documento),grupos(id,nombre,año,grados(nombre,nivel))&order=created_at.desc", token),
        api("/grupos?select=*,grados(nombre,nivel)&order=año.desc,nombre", token),
      ]);
      setMats(m || []); setGrupos(g || []);
      setAño((a) => a || String(Math.max(...(g || []).map((x) => x.año), new Date().getFullYear())));
    } catch (e) { setMats([]); show("error", msgErr(e)); }
  };
  useEffect(() => { cargar(); }, [token]); // eslint-disable-line

  if (mats === null) return <Loading text="CARGANDO MATRÍCULAS..." />;
  const años = [...new Set([...grupos.map((g) => g.año), ...mats.map((m) => m.año)])].sort((a, b) => b - a);
  const filtradas = mats.filter((m) =>
    (!año || String(m.año) === año) && (!estado || m.estado === estado) && (!grado || m.grupos?.grados?.nombre === grado) &&
    (!q || `${m.estudiantes?.nombre} ${m.estudiantes?.apellido} ${m.estudiantes?.numero_documento}`.toLowerCase().includes(q.toLowerCase())));
  const pend = mats.filter((m) => String(m.año) === año && m.estado === "pendiente").length;

  return (
    <div>
      <PageHeader title="MATRÍCULAS" sub={`${filtradas.length} matrícula${filtradas.length !== 1 ? "s" : ""}${pend ? ` · ${pend} pendiente${pend !== 1 ? "s" : ""} por revisar` : ""}`}
        right={<Btn kind="gold" onClick={() => setWizard(true)} style={{ fontFamily: "'Orbitron',monospace", letterSpacing: 1 }}>➕ NUEVA MATRÍCULA</Btn>} />
      {toast}
      <div style={{ display: "flex", gap: 10, marginBottom: 18, flexWrap: "wrap" }}>
        <input className="search-input" placeholder="🔍 Buscar estudiante o documento..." value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="filter-select" value={año} onChange={(e) => setAño(e.target.value)}>{años.map((a) => <option key={a} value={a}>Año {a}</option>)}</select>
        <select className="filter-select" value={grado} onChange={(e) => setGrado(e.target.value)}><option value="">Todos los grados</option>{Array.from({ length: 11 }, (_, i) => <option key={i} value={String(i + 1)}>Grado {i + 1}°</option>)}</select>
        <select className="filter-select" value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos los estados</option><option value="pendiente">Pendiente</option><option value="aprobada">Aprobada</option><option value="rechazada">Rechazada</option><option value="retirado">Retirado</option></select>
      </div>
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, overflow: "hidden" }}>
        {filtradas.length === 0 ? <Empty icon="📋" text="SIN MATRÍCULAS EN ESTE FILTRO" /> : (
          <div className="tscroll"><table className="tbl">
            <thead><tr><th>ESTUDIANTE</th><th>GRADO / GRUPO</th><th>ESTADO</th><th>SEGURO</th><th>FECHA</th><th>ACCIONES</th></tr></thead>
            <tbody>{filtradas.map((m) => { const [s, sc] = seguroInfo(m); return (
              <tr key={m.id} className="hov" style={{ cursor: "pointer" }} onClick={() => setDet(m)}>
                <td><div style={{ fontWeight: 600, color: "rgba(255,255,255,0.9)" }}>{m.estudiantes?.nombre} {m.estudiantes?.apellido}</div><div style={{ fontSize: 11, color: C.muted }}>{m.estudiantes?.numero_documento}</div></td>
                <td style={{ color: C.blue, fontWeight: 600 }}>{m.grupos ? labelGrupo(m.grupos) : "—"}</td>
                <td>{estadoBadge(m.estado)}</td>
                <td style={{ color: sc, fontSize: 12, fontWeight: 600 }}>{m.seguro_estudiantil ? "🛡️ " : ""}{s}</td>
                <td style={{ fontSize: 12 }}>{m.fecha_matricula ? new Date(m.fecha_matricula + "T00:00:00").toLocaleDateString("es-CO") : "—"}</td>
                <td onClick={(e) => e.stopPropagation()}><Btn small kind="blue" onClick={() => setDet(m)}>Abrir</Btn></td>
              </tr>); })}</tbody>
          </table></div>
        )}
      </div>
      {wizard && <Wizard token={token} grupos={grupos} añoDefault={año || new Date().getFullYear()} onCancel={() => setWizard(false)} onDone={(r) => { setWizard(false); show(r.kind, r.text); cargar(); }} />}
      {det && <Detalle token={token} m={det} onClose={() => setDet(null)} onChanged={cargar} />}
    </div>
  );
}
