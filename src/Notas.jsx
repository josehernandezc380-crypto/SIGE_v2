import { useState, useEffect } from "react";
import { api, cmpGrupo, labelGrupoAño, desempeno, fmtNota, promedio, msgErr } from "./lib.js";
import { C, Field, Btn, Alert, Loading, Empty, PageHeader, useToast } from "./ui.jsx";

const colorDes = { Superior: C.green, Alto: C.blue, "Básico": C.gold, Bajo: C.red, "—": C.muted };

export default function Notas({ token, rol, userId }) {
  const [ready, setReady] = useState(false);
  const [docente, setDocente] = useState(null);
  const [sinCuenta, setSinCuenta] = useState(false);
  const [asigs, setAsigs] = useState([]);
  const [grupos, setGrupos] = useState([]);
  const [materias, setMaterias] = useState([]);
  const [periodos, setPeriodos] = useState([]);
  const [sel, setSel] = useState({ grupo: "", materia: "", periodo: "" });
  const [alumnos, setAlumnos] = useState(null);
  const [vals, setVals] = useState({});
  const [pend, setPend] = useState(0);
  const [saving, setSaving] = useState(false);
  const [toast, show] = useToast();

  useEffect(() => {
    (async () => {
      try {
        const per = await api("/periodos?select=*&order=año.desc,numero", token);
        setPeriodos(per || []);
        if (rol === "docente") {
          const d = await api(`/docentes?user_id=eq.${userId}&select=id,nombre,apellido`, token);
          if (!d?.length) { setSinCuenta(true); return; }
          setDocente(d[0]);
          const a = await api(`/asignaciones?docente_id=eq.${d[0].id}&select=*,materias(id,nombre),grupos(id,nombre,año,grados(nombre))`, token);
          setAsigs(a || []);
        } else {
          const [g, m, a] = await Promise.all([
            api("/grupos?select=*,grados(nombre)&order=año.desc,nombre", token),
            api("/materias?select=*&order=nombre", token),
            api("/asignaciones?select=docente_id,materia_id,grupo_id", token),
          ]);
          setGrupos(g || []); setMaterias(m || []); setAsigs(a || []);
        }
      } catch (e) { show("error", msgErr(e)); }
      finally { setReady(true); }
    })();
  }, [token, rol, userId]); // eslint-disable-line

  // Opciones según el rol
  const gruposOpc = rol === "docente"
    ? [...new Map(asigs.map((a) => [a.grupo_id, a.grupos])).values()].filter(Boolean).sort(cmpGrupo)
    : [...grupos].sort(cmpGrupo);
  const materiasOpc = rol === "docente"
    ? asigs.filter((a) => a.grupo_id === sel.grupo).map((a) => a.materias).filter(Boolean)
    : materias;
  const grupoSel = gruposOpc.find((g) => g.id === sel.grupo);
  const periodosOpc = periodos.filter((p) => grupoSel && p.año === grupoSel.año);

  const cambiar = (k, v) => setSel((s) => {
    const n = { ...s, [k]: v };
    if (k === "grupo") { n.materia = ""; n.periodo = ""; }
    if (k === "grupo" && v) {
      const g = gruposOpc.find((x) => x.id === v);
      const ps = periodos.filter((p) => p.año === g?.año);
      n.periodo = (ps.find((p) => p.activo) || ps[0])?.id || "";
    }
    return n;
  });

  // Cargar alumnos y notas existentes
  useEffect(() => {
    setAlumnos(null);
    if (!sel.grupo || !sel.materia || !sel.periodo) return;
    (async () => {
      try {
        const [mats, notas] = await Promise.all([
          api(`/matriculas?grupo_id=eq.${sel.grupo}&select=estado,estudiante_id,estudiantes(id,nombre,apellido,numero_documento)`, token),
          api(`/notas?grupo_id=eq.${sel.grupo}&materia_id=eq.${sel.materia}&periodo_id=eq.${sel.periodo}&select=*`, token),
        ]);
        const aprob = (mats || []).filter((m) => m.estado === "aprobada" && m.estudiantes).map((m) => m.estudiantes).sort((a, b) => `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`));
        setPend((mats || []).filter((m) => m.estado === "pendiente").length);
        const v = {};
        aprob.forEach((a) => { const n = (notas || []).find((x) => x.estudiante_id === a.id); v[a.id] = { nota: n ? String(n.nota) : "", obs: n?.observacion || "", guardada: !!n }; });
        setVals(v); setAlumnos(aprob);
      } catch (e) { show("error", msgErr(e)); setAlumnos([]); }
    })();
  }, [sel.grupo, sel.materia, sel.periodo, token]); // eslint-disable-line

  const setV = (id, k, val) => setVals((v) => ({ ...v, [id]: { ...v[id], [k]: val, dirty: true } }));
  const docenteId = rol === "docente" ? docente?.id : asigs.find((a) => a.grupo_id === sel.grupo && a.materia_id === sel.materia)?.docente_id ?? null;

  const guardar = async () => {
    const filas = [];
    for (const a of alumnos) {
      const v = vals[a.id];
      if (v.nota === "" || v.nota == null) continue;
      const n = Math.round(Number(String(v.nota).replace(",", ".")) * 10) / 10;
      if (isNaN(n) || n < 1 || n > 5) return show("error", `La nota de ${a.apellido} ${a.nombre} debe estar entre 1.0 y 5.0.`);
      filas.push({ estudiante_id: a.id, materia_id: sel.materia, periodo_id: sel.periodo, grupo_id: sel.grupo, nota: n, docente_id: docenteId, observacion: v.obs?.trim() || null });
    }
    if (!filas.length) return show("warn", "No hay notas para guardar.");
    setSaving(true);
    try {
      await api("/notas?on_conflict=estudiante_id,materia_id,periodo_id", token, { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(filas) });
      setVals((v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, { ...x, dirty: false, guardada: x.guardada || (x.nota !== "" && x.nota != null) }])));
      show("ok", `${filas.length} nota${filas.length !== 1 ? "s" : ""} guardada${filas.length !== 1 ? "s" : ""} correctamente.`);
    } catch (e) { show("error", msgErr(e)); }
    setSaving(false);
  };

  if (!ready) return <Loading text="CARGANDO..." />;
  if (sinCuenta) return <Alert kind="warn">Tu cuenta aún no está vinculada a un docente. Pide al administrador que la vincule en Configuración → Cuentas.</Alert>;

  const notasNum = alumnos ? alumnos.map((a) => vals[a.id]?.nota).filter((x) => x !== "" && x != null).map((x) => Number(String(x).replace(",", "."))) : [];
  const prom = promedio(notasNum);

  return (
    <div>
      <PageHeader title="INGRESO DE NOTAS" sub={rol === "docente" ? `Docente: ${docente?.nombre} ${docente?.apellido} · escala 1.0 a 5.0` : "Escala 1.0 a 5.0"} />
      {toast}
      {rol === "docente" && !asigs.length && <Alert kind="warn">Aún no tienes materias asignadas. Pide al administrador que te asigne grupos y materias.</Alert>}
      <div className="two-col" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
        <Field label="Grupo" value={sel.grupo} onChange={(v) => cambiar("grupo", v)} options={[{ value: "", label: "— Seleccionar —" }, ...gruposOpc.map((g) => ({ value: g.id, label: labelGrupoAño(g) }))]} />
        <Field label="Materia" value={sel.materia} onChange={(v) => cambiar("materia", v)} disabled={!sel.grupo} options={[{ value: "", label: "— Seleccionar —" }, ...materiasOpc.map((m) => ({ value: m.id, label: m.nombre }))]} />
        <Field label="Período" value={sel.periodo} onChange={(v) => cambiar("periodo", v)} disabled={!sel.grupo} options={[{ value: "", label: periodosOpc.length || !sel.grupo ? "— Seleccionar —" : "Sin períodos para este año" }, ...periodosOpc.map((p) => ({ value: p.id, label: `Período ${p.numero}${p.activo ? " (activo)" : ""}` }))]} />
      </div>

      {sel.grupo && sel.materia && sel.periodo && (alumnos === null ? <Loading /> : (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, overflow: "hidden", marginTop: 6 }}>
          {pend > 0 && <div style={{ padding: "10px 16px", fontSize: 12, color: C.gold, background: "rgba(255,200,0,0.06)" }}>⏳ {pend} estudiante{pend !== 1 ? "s" : ""} con matrícula pendiente no aparece{pend !== 1 ? "n" : ""} hasta que se apruebe.</div>}
          {alumnos.length === 0 ? <Empty icon="👨‍🎓" text="NO HAY ESTUDIANTES CON MATRÍCULA APROBADA EN ESTE GRUPO" /> : (<>
            <div className="tscroll"><table className="tbl">
              <thead><tr><th>#</th><th>ESTUDIANTE</th><th>NOTA (1.0–5.0)</th><th>DESEMPEÑO</th><th>OBSERVACIÓN</th></tr></thead>
              <tbody>{alumnos.map((a, i) => { const v = vals[a.id] || {}; const n = v.nota === "" || v.nota == null ? null : Number(String(v.nota).replace(",", ".")); const d = desempeno(n); return (
                <tr key={a.id}>
                  <td style={{ color: C.muted }}>{i + 1}</td>
                  <td><div style={{ fontWeight: 600, color: "rgba(255,255,255,0.9)" }}>{a.apellido} {a.nombre}</div><div style={{ fontSize: 11, color: C.muted }}>{a.numero_documento}</div></td>
                  <td><input type="number" min="1" max="5" step="0.1" value={v.nota ?? ""} onChange={(e) => setV(a.id, "nota", e.target.value)} placeholder="—" style={{ width: 90, padding: "8px 10px", background: "rgba(255,255,255,0.05)", border: `1px solid ${v.dirty ? "#ffc800" : "rgba(30,100,255,0.3)"}`, borderRadius: 8, color: "white", fontSize: 14, textAlign: "center", outline: "none", colorScheme: "dark" }} /></td>
                  <td style={{ color: colorDes[d], fontWeight: 700, fontSize: 12 }}>{d}</td>
                  <td><input value={v.obs ?? ""} onChange={(e) => setV(a.id, "obs", e.target.value)} placeholder="Opcional" style={{ width: "100%", minWidth: 160, padding: "8px 10px", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(30,100,255,0.2)", borderRadius: 8, color: "white", fontSize: 12, outline: "none" }} /></td>
                </tr>); })}</tbody>
            </table></div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px", flexWrap: "wrap", gap: 10, borderTop: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 12, color: C.text2 }}>Promedio del grupo: <b style={{ color: "white" }}>{fmtNota(prom)}</b> · {notasNum.length}/{alumnos.length} con nota</div>
              <Btn kind="gold" onClick={guardar} disabled={saving} style={{ fontFamily: "'Orbitron',monospace", letterSpacing: 1 }}>{saving ? "GUARDANDO..." : "GUARDAR NOTAS"}</Btn>
            </div>
          </>)}
        </div>
      ))}
    </div>
  );
}
