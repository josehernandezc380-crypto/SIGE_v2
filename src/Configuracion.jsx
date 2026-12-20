import { useState, useEffect, useCallback } from "react";
import { api, cmpGrupo, labelGrupo, labelGrupoAño, msgErr } from "./lib.js";
import { C, Field, Btn, Alert, Modal, Confirm, Loading, Empty, PageHeader, Tabs, Card, useToast } from "./ui.jsx";

function useData(token, path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const reload = useCallback(async () => {
    try { setData(await api(path, token)); setError(""); } catch (e) { setError(msgErr(e)); setData((d) => d ?? []); }
  }, [path, token]);
  useEffect(() => { reload(); }, [reload]);
  return { data, error, reload };
}
const nul = (v) => (v === "" || v == null ? null : typeof v === "string" ? v.trim() : v);
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const fmtF = (s) => new Date(s + "T00:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" });
const Actions = ({ children }) => <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{children}</div>;
const TableBox = ({ children }) => <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, overflow: "hidden", marginBottom: 16 }}><div className="tscroll">{children}</div></div>;

// ───────────── PERÍODOS ─────────────
function Periodos({ token }) {
  const { data, error, reload } = useData(token, "/periodos?select=*&order=año.desc,numero");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  if (data === null) return <Loading />;

  const abrirGenerar = () => { setForm({ año: String(new Date().getFullYear() + 1), n: "3", inicio: "", fin: "" }); setModal("gen"); };
  const generar = async () => {
    const n = Number(form.n);
    if (!form.año || !form.inicio || !form.fin || form.fin <= form.inicio) return show("error", "Completa el año y un rango de fechas válido.");
    const total = (new Date(form.fin) - new Date(form.inicio)) / 86400000 + 1;
    const filas = []; let ini = form.inicio;
    for (let i = 1; i <= n; i++) {
      const fin = i === n ? form.fin : addDays(form.inicio, Math.round((total * i) / n) - 1);
      filas.push({ numero: i, año: Number(form.año), fecha_inicio: ini, fecha_fin: fin, activo: false });
      ini = addDays(fin, 1);
    }
    setBusy(true);
    try { await api("/periodos", token, { method: "POST", body: JSON.stringify(filas) }); setModal(null); show("ok", `${n} períodos creados para ${form.año}. Ajusta las fechas si lo necesitas.`); reload(); }
    catch (e) { show("error", e.code === "23505" ? `Ya existen períodos para ${form.año}. Edita o elimina los existentes.` : msgErr(e)); }
    setBusy(false);
  };
  const guardar = async () => {
    if (!form.numero || !form.fecha_inicio || !form.fecha_fin || form.fecha_fin < form.fecha_inicio) return show("error", "Revisa número y fechas.");
    setBusy(true);
    try {
      const body = { numero: Number(form.numero), fecha_inicio: form.fecha_inicio, fecha_fin: form.fecha_fin };
      if (form.id) await api(`/periodos?id=eq.${form.id}`, token, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/periodos", token, { method: "POST", body: JSON.stringify({ ...body, año: Number(form.año), activo: false }) });
      setModal(null); show("ok", "Período guardado."); reload();
    } catch (e) { show("error", e.code === "23505" ? "Ya existe ese número de período en ese año." : msgErr(e)); }
    setBusy(false);
  };
  const activar = async (p) => {
    try {
      await api("/periodos?activo=eq.true", token, { method: "PATCH", body: JSON.stringify({ activo: false }) });
      await api(`/periodos?id=eq.${p.id}`, token, { method: "PATCH", body: JSON.stringify({ activo: true }) });
      show("ok", `Período ${p.numero} de ${p.año} marcado como activo.`); reload();
    } catch (e) { show("error", msgErr(e)); }
  };
  const borrar = async () => {
    setBusy(true);
    try { await api(`/periodos?id=eq.${form.id}`, token, { method: "DELETE" }); setModal(null); show("ok", "Período eliminado."); reload(); } catch (e) { show("error", msgErr(e)); }
    setBusy(false);
  };
  const porAño = data.reduce((a, p) => { (a[p.año] ||= []).push(p); return a; }, {});

  return (<div>
    {toast}{error && <Alert>{error}</Alert>}
    <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
      <Btn kind="gold" onClick={abrirGenerar}>⚡ Configurar año escolar</Btn>
      <Btn kind="blue" onClick={() => { setForm({ año: String(new Date().getFullYear()), numero: "", fecha_inicio: "", fecha_fin: "" }); setModal("edit"); }}>➕ Agregar período</Btn>
    </div>
    <div style={{ fontSize: 12, color: C.text2, marginBottom: 16 }}>Cada institución define cuántos períodos tiene y sus fechas. «Configurar año escolar» crea los períodos repartiendo el calendario en partes iguales.</div>
    {Object.keys(porAño).length === 0 && <Empty icon="📅" text="SIN PERÍODOS CONFIGURADOS" />}
    {Object.entries(porAño).sort((a, b) => b[0] - a[0]).map(([año, ps]) => (
      <div key={año}><div style={{ fontFamily: "'Orbitron',monospace", fontSize: 12, color: C.blue, letterSpacing: 2, margin: "6px 0 8px" }}>AÑO {año} · {ps.length} período{ps.length !== 1 ? "s" : ""}</div>
        <TableBox><table className="tbl"><thead><tr><th>PERÍODO</th><th>INICIO</th><th>FIN</th><th>ESTADO</th><th>ACCIONES</th></tr></thead>
          <tbody>{ps.map((p) => (<tr key={p.id}><td style={{ fontWeight: 700, color: "white" }}>Período {p.numero}</td><td>{fmtF(p.fecha_inicio)}</td><td>{fmtF(p.fecha_fin)}</td>
            <td>{p.activo ? <span style={{ color: C.green, fontWeight: 700, fontSize: 12 }}>● ACTIVO</span> : <span style={{ color: C.muted, fontSize: 12 }}>Inactivo</span>}</td>
            <td><Actions>{!p.activo && <Btn small kind="green" onClick={() => activar(p)}>Activar</Btn>}<Btn small kind="blue" onClick={() => { setForm({ ...p, año: String(p.año), numero: String(p.numero) }); setModal("edit"); }}>Editar</Btn><Btn small onClick={() => { setForm(p); setModal("del"); }}>🗑️</Btn></Actions></td></tr>))}</tbody></table></TableBox></div>))}

    {modal === "gen" && <Modal title="⚡ CONFIGURAR AÑO ESCOLAR" onClose={() => setModal(null)} width={480}>
      <div className="two-col"><Field label="Año" type="number" value={form.año} onChange={set("año")} />
        <Field label="Número de períodos" value={form.n} onChange={set("n")} options={[2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: `${n} períodos` }))} />
        <Field label="Inicio de clases" type="date" value={form.inicio} onChange={set("inicio")} /><Field label="Fin de clases" type="date" value={form.fin} onChange={set("fin")} /></div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}><Btn onClick={() => setModal(null)}>Cancelar</Btn><Btn kind="gold" onClick={generar} disabled={busy}>{busy ? "Creando..." : "Crear períodos"}</Btn></div></Modal>}
    {modal === "edit" && <Modal title={form.id ? "✏️ EDITAR PERÍODO" : "➕ NUEVO PERÍODO"} onClose={() => setModal(null)} width={480}>
      <div className="two-col"><Field label="Año" type="number" value={form.año} onChange={set("año")} disabled={!!form.id} /><Field label="Número" type="number" value={form.numero} onChange={set("numero")} />
        <Field label="Inicio" type="date" value={form.fecha_inicio} onChange={set("fecha_inicio")} /><Field label="Fin" type="date" value={form.fecha_fin} onChange={set("fecha_fin")} /></div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}><Btn onClick={() => setModal(null)}>Cancelar</Btn><Btn kind="gold" onClick={guardar} disabled={busy}>Guardar</Btn></div></Modal>}
    {modal === "del" && <Confirm title="⚠️ ELIMINAR PERÍODO" text={<>¿Eliminar el <b>período {form.numero} de {form.año}</b>? Se borrarán también <b>todas las notas</b> registradas en ese período. Esta acción no se puede deshacer.</>} onCancel={() => setModal(null)} onConfirm={borrar} busy={busy} label="Sí, eliminar" />}
  </div>);
}

// ───────────── GRUPOS ─────────────
function Grupos({ token }) {
  const { data: grupos, error, reload } = useData(token, "/grupos?select=*,grados(id,nombre,nivel)&order=año.desc,nombre");
  const { data: grados } = useData(token, "/grados?select=*");
  const [año, setAño] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ grado: "todos", nombres: "A, B" });
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();
  if (grupos === null || grados === null) return <Loading />;

  const maxAño = Math.max(...grupos.map((g) => g.año), new Date().getFullYear());
  const años = [...new Set([maxAño + 1, ...grupos.map((g) => g.año)])].sort((a, b) => b - a);
  const añoSel = año || String(maxAño);
  const delAño = grupos.filter((g) => String(g.año) === añoSel);
  const anterior = grupos.filter((g) => String(g.año) === String(Number(añoSel) - 1));
  const gradosOrd = [...grados].sort((a, b) => Number(a.nombre) - Number(b.nombre));

  const crear = async (filas) => {
    setBusy(true);
    try { await api("/grupos?on_conflict=grado_id,nombre,año", token, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify(filas) }); setModal(false); show("ok", "Grupos creados (los que ya existían se omitieron)."); reload(); }
    catch (e) { show("error", msgErr(e)); }
    setBusy(false);
  };
  const crearForm = () => {
    const nombres = [...new Set(form.nombres.split(/[,\s]+/).map((s) => s.trim().toUpperCase()).filter(Boolean))];
    if (!nombres.length || nombres.some((n) => n.length > 5)) return show("error", "Escribe nombres de grupo separados por coma (ej: A, B, C).");
    const gs = form.grado === "todos" ? gradosOrd : gradosOrd.filter((g) => g.id === form.grado);
    crear(gs.flatMap((g) => nombres.map((nombre) => ({ grado_id: g.id, nombre, año: Number(añoSel) }))));
  };
  const copiar = () => crear(anterior.map((g) => ({ grado_id: g.grado_id, nombre: g.nombre, año: Number(añoSel) })));
  const borrar = async (g) => {
    try {
      const m = await api(`/matriculas?grupo_id=eq.${g.id}&select=id&limit=1`, token);
      if (m?.length) return show("error", `El grupo ${labelGrupo(g)} tiene matrículas; no se puede eliminar.`);
      await api(`/grupos?id=eq.${g.id}`, token, { method: "DELETE" }); show("ok", "Grupo eliminado."); reload();
    } catch (e) { show("error", msgErr(e)); }
  };

  return (<div>
    {toast}{error && <Alert>{error}</Alert>}
    <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap", alignItems: "center" }}>
      <select className="filter-select" value={añoSel} onChange={(e) => setAño(e.target.value)}>{años.map((a) => <option key={a} value={a}>Año {a}</option>)}</select>
      <Btn kind="gold" onClick={() => setModal(true)}>➕ Crear grupos</Btn>
      {!delAño.length && anterior.length > 0 && <Btn kind="blue" onClick={copiar} disabled={busy}>📋 Copiar estructura de {Number(añoSel) - 1}</Btn>}
    </div>
    {delAño.length === 0 ? <Empty icon="👥" text={`SIN GRUPOS EN ${añoSel}`} /> : (
      <Card>{gradosOrd.map((gr) => { const gs = delAño.filter((g) => g.grado_id === gr.id).sort(cmpGrupo); if (!gs.length) return null; return (
        <div key={gr.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: `1px solid ${C.border}`, flexWrap: "wrap" }}>
          <div style={{ width: 90, fontFamily: "'Orbitron',monospace", fontSize: 12, color: C.blue }}>Grado {gr.nombre}°</div>
          <div style={{ fontSize: 11, color: C.muted, width: 80, textTransform: "capitalize" }}>{gr.nivel}</div>
          {gs.map((g) => <span key={g.id} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 99, background: "rgba(30,144,255,0.12)", border: "1px solid rgba(30,144,255,0.3)", color: "white", fontSize: 13 }}>{g.nombre}<span onClick={() => borrar(g)} title="Eliminar" style={{ cursor: "pointer", color: C.muted, fontSize: 14 }}>×</span></span>)}
        </div>); })}</Card>)}
    {modal && <Modal title={`➕ CREAR GRUPOS — ${añoSel}`} onClose={() => setModal(false)} width={460}>
      <Field label="Grado" value={form.grado} onChange={(v) => setForm((f) => ({ ...f, grado: v }))} options={[{ value: "todos", label: "Todos los grados (1° a 11°)" }, ...gradosOrd.map((g) => ({ value: g.id, label: `Grado ${g.nombre}°` }))]} />
      <Field label="Grupos (separados por coma)" value={form.nombres} onChange={(v) => setForm((f) => ({ ...f, nombres: v }))} placeholder="A, B, C" />
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}><Btn onClick={() => setModal(false)}>Cancelar</Btn><Btn kind="gold" onClick={crearForm} disabled={busy}>Crear</Btn></div></Modal>}
  </div>);
}

// ───────────── MATERIAS ─────────────
function Materias({ token }) {
  const { data, error, reload } = useData(token, "/materias?select=*&order=nombre");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();
  if (data === null) return <Loading />;
  const guardar = async () => {
    if (!form.nombre?.trim()) return show("error", "El nombre es obligatorio.");
    setBusy(true);
    try {
      const body = JSON.stringify({ nombre: form.nombre.trim(), codigo: nul(form.codigo) });
      if (form.id) await api(`/materias?id=eq.${form.id}`, token, { method: "PATCH", body }); else await api("/materias", token, { method: "POST", body });
      setModal(null); show("ok", "Materia guardada."); reload();
    } catch (e) { show("error", msgErr(e)); }
    setBusy(false);
  };
  const borrar = async () => { setBusy(true); try { await api(`/materias?id=eq.${form.id}`, token, { method: "DELETE" }); setModal(null); show("ok", "Materia eliminada."); reload(); } catch (e) { show("error", msgErr(e)); } setBusy(false); };
  return (<div>
    {toast}{error && <Alert>{error}</Alert>}
    <div style={{ marginBottom: 16 }}><Btn kind="gold" onClick={() => { setForm({ nombre: "", codigo: "" }); setModal("edit"); }}>➕ Nueva materia</Btn></div>
    <TableBox><table className="tbl"><thead><tr><th>MATERIA</th><th>CÓDIGO</th><th>ACCIONES</th></tr></thead>
      <tbody>{data.map((m) => <tr key={m.id}><td style={{ color: "white", fontWeight: 600 }}>{m.nombre}</td><td>{m.codigo || "—"}</td><td><Actions><Btn small kind="blue" onClick={() => { setForm(m); setModal("edit"); }}>Editar</Btn><Btn small onClick={() => { setForm(m); setModal("del"); }}>🗑️</Btn></Actions></td></tr>)}</tbody></table></TableBox>
    {modal === "edit" && <Modal title={form.id ? "✏️ EDITAR MATERIA" : "➕ NUEVA MATERIA"} onClose={() => setModal(null)} width={440}>
      <Field label="Nombre" value={form.nombre} onChange={(v) => setForm((f) => ({ ...f, nombre: v }))} /><Field label="Código (opcional)" value={form.codigo} onChange={(v) => setForm((f) => ({ ...f, codigo: v }))} />
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}><Btn onClick={() => setModal(null)}>Cancelar</Btn><Btn kind="gold" onClick={guardar} disabled={busy}>Guardar</Btn></div></Modal>}
    {modal === "del" && <Confirm title="⚠️ ELIMINAR MATERIA" text={<>¿Eliminar <b>{form.nombre}</b>? Se borrarán también <b>todas sus notas y asignaciones</b>. No se puede deshacer.</>} onCancel={() => setModal(null)} onConfirm={borrar} busy={busy} label="Sí, eliminar" />}
  </div>);
}

// ───────────── DOCENTES ─────────────
function Docentes({ token }) {
  const { data, error, reload } = useData(token, "/docentes?select=*&order=apellido");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();
  if (data === null) return <Loading />;
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const guardar = async () => {
    if (!form.nombre?.trim() || !form.apellido?.trim() || !form.cedula?.trim() || !form.email?.trim()) return show("error", "Nombre, apellido, cédula y correo son obligatorios.");
    setBusy(true);
    try {
      const body = JSON.stringify({ nombre: form.nombre.trim(), apellido: form.apellido.trim(), cedula: form.cedula.trim(), email: form.email.trim(), telefono: nul(form.telefono) });
      if (form.id) await api(`/docentes?id=eq.${form.id}`, token, { method: "PATCH", body }); else await api("/docentes", token, { method: "POST", body: JSON.stringify({ ...JSON.parse(body), activo: true }) });
      setModal(null); show("ok", "Docente guardado."); reload();
    } catch (e) { show("error", e.code === "23505" ? "Ya existe un docente con esa cédula o correo." : msgErr(e)); }
    setBusy(false);
  };
  const toggle = async (d) => { try { await api(`/docentes?id=eq.${d.id}`, token, { method: "PATCH", body: JSON.stringify({ activo: !d.activo }) }); reload(); } catch (e) { show("error", msgErr(e)); } };
  return (<div>
    {toast}{error && <Alert>{error}</Alert>}
    <div style={{ marginBottom: 16 }}><Btn kind="gold" onClick={() => { setForm({ nombre: "", apellido: "", cedula: "", email: "", telefono: "" }); setModal("edit"); }}>➕ Nuevo docente</Btn></div>
    {data.length === 0 ? <Empty icon="👩‍🏫" text="SIN DOCENTES REGISTRADOS" /> : <TableBox><table className="tbl"><thead><tr><th>DOCENTE</th><th>CÉDULA</th><th>CORREO</th><th>CUENTA</th><th>ESTADO</th><th>ACCIONES</th></tr></thead>
      <tbody>{data.map((d) => <tr key={d.id} style={{ opacity: d.activo ? 1 : 0.5 }}><td style={{ color: "white", fontWeight: 600 }}>{d.apellido} {d.nombre}</td><td>{d.cedula}</td><td>{d.email}</td>
        <td style={{ color: d.user_id ? C.green : C.muted, fontSize: 12 }}>{d.user_id ? "● Vinculada" : "Sin vincular"}</td><td style={{ fontSize: 12 }}>{d.activo ? "Activo" : "Inactivo"}</td>
        <td><Actions><Btn small kind="blue" onClick={() => { setForm(d); setModal("edit"); }}>Editar</Btn><Btn small onClick={() => toggle(d)}>{d.activo ? "Desactivar" : "Activar"}</Btn></Actions></td></tr>)}</tbody></table></TableBox>}
    {modal === "edit" && <Modal title={form.id ? "✏️ EDITAR DOCENTE" : "➕ NUEVO DOCENTE"} onClose={() => setModal(null)} width={520}>
      <div className="two-col"><Field label="Nombre" value={form.nombre} onChange={set("nombre")} /><Field label="Apellido" value={form.apellido} onChange={set("apellido")} /><Field label="Cédula" value={form.cedula} onChange={set("cedula")} /><Field label="Teléfono" value={form.telefono} onChange={set("telefono")} /></div>
      <Field label="Correo" type="email" value={form.email} onChange={set("email")} />
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}><Btn onClick={() => setModal(null)}>Cancelar</Btn><Btn kind="gold" onClick={guardar} disabled={busy}>Guardar</Btn></div></Modal>}
  </div>);
}

// ───────────── ASIGNACIONES ─────────────
function Asignaciones({ token }) {
  const { data, error, reload } = useData(token, "/asignaciones?select=*,docentes(nombre,apellido),materias(nombre),grupos(nombre,año,grados(nombre))&order=año.desc");
  const { data: docentes } = useData(token, "/docentes?select=id,nombre,apellido&activo=eq.true&order=apellido");
  const { data: materias } = useData(token, "/materias?select=id,nombre&order=nombre");
  const { data: grupos } = useData(token, "/grupos?select=*,grados(nombre)&order=año.desc,nombre");
  const [año, setAño] = useState("");
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ docente: "", materia: "", grupos: [] });
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();
  if ([data, docentes, materias, grupos].some((x) => x === null)) return <Loading />;

  const años = [...new Set(grupos.map((g) => g.año))].sort((a, b) => b - a);
  const añoSel = año || String(años[0] || new Date().getFullYear());
  const lista = data.filter((a) => String(a.año) === añoSel).sort((a, b) => `${a.docentes?.apellido}`.localeCompare(`${b.docentes?.apellido}`));
  const gruposAño = grupos.filter((g) => String(g.año) === añoSel).sort(cmpGrupo);

  const crear = async () => {
    if (!form.docente || !form.materia || !form.grupos.length) return show("error", "Elige docente, materia y al menos un grupo.");
    setBusy(true);
    const fallos = [];
    for (const gid of form.grupos) {
      try { await api("/asignaciones", token, { method: "POST", body: JSON.stringify({ docente_id: form.docente, materia_id: form.materia, grupo_id: gid, año: Number(añoSel) }) }); }
      catch (e) { const g = grupos.find((x) => x.id === gid); fallos.push(e.code === "23505" ? `${labelGrupo(g)} (esa materia ya tiene docente)` : labelGrupo(g)); }
    }
    setBusy(false); setModal(false); reload();
    fallos.length ? show("warn", `No se asignó: ${fallos.join(", ")}.`) : show("ok", "Asignaciones creadas.");
  };
  const borrar = async (a) => { try { await api(`/asignaciones?id=eq.${a.id}`, token, { method: "DELETE" }); reload(); } catch (e) { show("error", msgErr(e)); } };
  const toggleG = (id) => setForm((f) => ({ ...f, grupos: f.grupos.includes(id) ? f.grupos.filter((x) => x !== id) : [...f.grupos, id] }));

  return (<div>
    {toast}{error && <Alert>{error}</Alert>}
    <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
      <select className="filter-select" value={añoSel} onChange={(e) => setAño(e.target.value)}>{(años.length ? años : [añoSel]).map((a) => <option key={a} value={a}>Año {a}</option>)}</select>
      <Btn kind="gold" onClick={() => { setForm({ docente: "", materia: "", grupos: [] }); setModal(true); }}>➕ Nueva asignación</Btn>
    </div>
    {lista.length === 0 ? <Empty icon="🔗" text={`SIN ASIGNACIONES EN ${añoSel}`} /> : <TableBox><table className="tbl"><thead><tr><th>DOCENTE</th><th>MATERIA</th><th>GRUPO</th><th></th></tr></thead>
      <tbody>{lista.map((a) => <tr key={a.id}><td style={{ color: "white", fontWeight: 600 }}>{a.docentes?.apellido} {a.docentes?.nombre}</td><td>{a.materias?.nombre}</td><td style={{ color: C.blue }}>{a.grupos ? labelGrupo(a.grupos) : "—"}</td><td><Btn small onClick={() => borrar(a)}>🗑️</Btn></td></tr>)}</tbody></table></TableBox>}
    {modal && <Modal title={`➕ NUEVA ASIGNACIÓN — ${añoSel}`} onClose={() => setModal(false)} width={560}>
      <div className="two-col"><Field label="Docente" value={form.docente} onChange={(v) => setForm((f) => ({ ...f, docente: v }))} options={[{ value: "", label: "— Seleccionar —" }, ...docentes.map((d) => ({ value: d.id, label: `${d.apellido} ${d.nombre}` }))]} />
        <Field label="Materia" value={form.materia} onChange={(v) => setForm((f) => ({ ...f, materia: v }))} options={[{ value: "", label: "— Seleccionar —" }, ...materias.map((m) => ({ value: m.id, label: m.nombre }))]} /></div>
      <div style={{ fontSize: 10, letterSpacing: 2, color: C.blue, fontFamily: "'Orbitron',monospace", marginBottom: 8 }}>GRUPOS</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>{gruposAño.map((g) => <label key={g.id} style={{ padding: "6px 12px", borderRadius: 8, cursor: "pointer", fontSize: 12, color: "white", border: form.grupos.includes(g.id) ? "1px solid #1e90ff" : `1px solid ${C.border}`, background: form.grupos.includes(g.id) ? "rgba(30,144,255,0.2)" : "rgba(255,255,255,0.02)" }}><input type="checkbox" checked={form.grupos.includes(g.id)} onChange={() => toggleG(g.id)} style={{ display: "none" }} />{g.grados?.nombre}° {g.nombre}</label>)}{!gruposAño.length && <span style={{ color: C.muted, fontSize: 13 }}>No hay grupos en {añoSel}.</span>}</div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}><Btn onClick={() => setModal(false)}>Cancelar</Btn><Btn kind="gold" onClick={crear} disabled={busy}>{busy ? "Guardando..." : "Asignar"}</Btn></div></Modal>}
  </div>);
}

// ───────────── CUENTAS ─────────────
function Cuentas({ token }) {
  const [tipo, setTipo] = useState("docente");
  const { data: docentes, reload: rd } = useData(token, "/docentes?select=id,nombre,apellido,email,user_id&activo=eq.true&order=apellido");
  const { data: estudiantes, reload: re } = useData(token, "/estudiantes?select=id,nombre,apellido,numero_documento,user_id&activo=eq.true&order=apellido");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, show] = useToast();
  if (docentes === null || estudiantes === null) return <Loading />;
  const lista = (tipo === "docente" ? docentes : estudiantes).filter((p) => !q || `${p.nombre} ${p.apellido} ${p.numero_documento || p.email || ""}`.toLowerCase().includes(q.toLowerCase())).slice(0, 25);

  const vincular = async () => {
    if (!sel || !email.trim()) return show("error", "Elige una persona e ingresa el correo de su cuenta.");
    setBusy(true);
    try {
      await api("/rpc/vincular_cuenta", token, { method: "POST", body: JSON.stringify({ p_email: email.trim(), p_tipo: tipo, p_id: sel.id }) });
      show("ok", `Cuenta ${email.trim()} vinculada a ${sel.nombre} ${sel.apellido}.`); setSel(null); setEmail(""); rd(); re();
    } catch (e) { show("error", e.code === "PGRST202" ? "Falta ejecutar el script SQL de migración (función vincular_cuenta)." : msgErr(e)); }
    setBusy(false);
  };
  return (<div>
    {toast}
    <Alert kind="warn">Paso previo: crea el usuario en Supabase → Authentication → Users → «Add user» (con «Auto confirm»). Luego vincúlalo aquí con su correo para que entre con el rol correcto.</Alert>
    <Tabs tabs={[{ id: "docente", label: "Docentes" }, { id: "estudiante", label: "Estudiantes" }]} value={tipo} onChange={(t) => { setTipo(t); setSel(null); setQ(""); }} />
    <div className="main-grid" style={{ gridTemplateColumns: "1fr 360px" }}>
      <Card><Field label="Buscar" value={q} onChange={setQ} placeholder="Nombre, documento o correo..." />
        {lista.map((p) => <div key={p.id} onClick={() => setSel(p)} style={{ display: "flex", justifyContent: "space-between", padding: "10px 12px", marginBottom: 6, borderRadius: 8, cursor: "pointer", fontSize: 13, color: C.text, border: sel?.id === p.id ? "1px solid #1e90ff" : `1px solid ${C.border}`, background: sel?.id === p.id ? "rgba(30,144,255,0.12)" : "rgba(255,255,255,0.02)" }}><span>{p.apellido} {p.nombre}</span><span style={{ color: p.user_id ? C.green : C.muted, fontSize: 11 }}>{p.user_id ? "● vinculada" : "sin cuenta"}</span></div>)}
        {!lista.length && <div style={{ color: C.muted, fontSize: 13 }}>Sin resultados.</div>}</Card>
      <Card title="◈ VINCULAR CUENTA"><div style={{ fontSize: 13, color: sel ? "white" : C.muted, marginBottom: 14 }}>{sel ? `${sel.nombre} ${sel.apellido}` : "Selecciona una persona de la lista"}</div>
        <Field label="Correo de la cuenta" type="email" value={email} onChange={setEmail} placeholder="usuario@correo.com" />
        <Btn kind="gold" onClick={vincular} disabled={busy || !sel} style={{ width: "100%" }}>{busy ? "Vinculando..." : "Vincular"}</Btn></Card>
    </div>
  </div>);
}

// ───────────── PRINCIPAL ─────────────
export default function Configuracion({ token }) {
  const [tab, setTab] = useState("periodos");
  const tabs = [{ id: "periodos", label: "📅 Períodos" }, { id: "grupos", label: "👥 Grupos" }, { id: "materias", label: "📚 Materias" }, { id: "docentes", label: "👩‍🏫 Docentes" }, { id: "asignaciones", label: "🔗 Asignaciones" }, { id: "cuentas", label: "🔑 Cuentas" }];
  return (
    <div>
      <PageHeader title="CONFIGURACIÓN" sub="Períodos, grupos, materias, docentes y cuentas de la institución" />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === "periodos" && <Periodos token={token} />}
      {tab === "grupos" && <Grupos token={token} />}
      {tab === "materias" && <Materias token={token} />}
      {tab === "docentes" && <Docentes token={token} />}
      {tab === "asignaciones" && <Asignaciones token={token} />}
      {tab === "cuentas" && <Cuentas token={token} />}
    </div>
  );
}
