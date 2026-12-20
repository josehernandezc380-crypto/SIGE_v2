import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { api, INSTITUCION, cmpGrupo, labelGrupo, desempeno, fmtNota, promedio, msgErr } from "./lib.js";
import { C, Field, Btn, Alert, Loading, Empty, PageHeader, Tabs, Card } from "./ui.jsx";

function PrintPortal({ children }) {
  const [el] = useState(() => { const d = document.createElement("div"); d.className = "print-portal"; return d; });
  useEffect(() => { document.body.appendChild(el); return () => { document.body.removeChild(el); }; }, [el]);
  return createPortal(children, el);
}

const th = { border: "1px solid #999", padding: "6px 8px", background: "#eef2f7", fontSize: 12, textAlign: "center" };
const td = { border: "1px solid #bbb", padding: "6px 8px", fontSize: 12, textAlign: "center" };

function Paper({ est, notas, periodos, grupo, año }) {
  const mats = {};
  notas.forEach((n) => { (mats[n.materia_id] ||= { nombre: n.materias?.nombre || "—", p: {} }).p[n.periodo_id] = Number(n.nota); });
  const filas = Object.values(mats).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const promMat = filas.map((f) => promedio(periodos.map((p) => f.p[p.id])));
  const general = promedio(promMat);
  return (
    <div className="paper" style={{ background: "#fff", color: "#111", maxWidth: 820, margin: "0 auto 24px", padding: "34px 38px", borderRadius: 10, fontFamily: "Georgia,'Times New Roman',serif", boxShadow: "0 4px 24px rgba(0,0,0,.4)" }}>
      <div style={{ textAlign: "center", borderBottom: "2px solid #0d2a5c", paddingBottom: 12, marginBottom: 16 }}>
        <div style={{ fontSize: 17, fontWeight: 700, color: "#0d2a5c", textTransform: "uppercase" }}>{INSTITUCION}</div>
        <div style={{ fontSize: 14, marginTop: 4, letterSpacing: 2 }}>BOLETÍN DE CALIFICACIONES — AÑO {año}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 6, fontSize: 13, marginBottom: 14 }}>
        <div><b>Estudiante:</b> {est.apellido} {est.nombre}</div>
        <div><b>Documento:</b> {est.tipo_documento || ""} {est.numero_documento}</div>
        <div><b>Grado / grupo:</b> {grupo ? labelGrupo(grupo) : "—"}</div>
      </div>
      {filas.length === 0 ? <div style={{ padding: 24, textAlign: "center", color: "#666", fontSize: 13 }}>Aún no hay notas registradas para este año.</div> : (
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead><tr><th style={{ ...th, textAlign: "left" }}>Asignatura</th>{periodos.map((p) => <th key={p.id} style={th}>P{p.numero}</th>)}<th style={th}>Prom.</th><th style={th}>Desempeño</th></tr></thead>
          <tbody>
            {filas.map((f, i) => (<tr key={f.nombre + i}>
              <td style={{ ...td, textAlign: "left" }}>{f.nombre}</td>
              {periodos.map((p) => <td key={p.id} style={{ ...td, color: f.p[p.id] != null && f.p[p.id] < 3 ? "#b00020" : "#111" }}>{fmtNota(f.p[p.id])}</td>)}
              <td style={{ ...td, fontWeight: 700 }}>{fmtNota(promMat[i])}</td><td style={td}>{desempeno(promMat[i])}</td>
            </tr>))}
            <tr><td style={{ ...td, textAlign: "left", fontWeight: 700, background: "#f6f8fb" }}>PROMEDIO</td>
              {periodos.map((p) => <td key={p.id} style={{ ...td, fontWeight: 700, background: "#f6f8fb" }}>{fmtNota(promedio(filas.map((f) => f.p[p.id])))}</td>)}
              <td style={{ ...td, fontWeight: 700, background: "#f6f8fb" }}>{fmtNota(general)}</td><td style={{ ...td, fontWeight: 700, background: "#f6f8fb" }}>{desempeno(general)}</td></tr>
          </tbody>
        </table>
      )}
      <div style={{ fontSize: 11, color: "#555", marginTop: 12 }}>Escala de desempeño: Superior 4.6–5.0 · Alto 4.0–4.5 · Básico 3.0–3.9 · Bajo 1.0–2.9. Notas en rojo: desempeño bajo.</div>
      <div style={{ display: "flex", justifyContent: "space-around", marginTop: 44, fontSize: 12 }}>
        <div style={{ textAlign: "center", width: 200, borderTop: "1px solid #333", paddingTop: 4 }}>Director(a) de grupo</div>
        <div style={{ textAlign: "center", width: 200, borderTop: "1px solid #333", paddingTop: 4 }}>Rector(a)</div>
      </div>
    </div>
  );
}

export default function Boletin({ token, rol, userId }) {
  const esEst = rol === "estudiante";
  const [modo, setModo] = useState("est");
  const [periodosAll, setPeriodosAll] = useState([]);
  const [grupos, setGrupos] = useState([]);
  const [estudiantes, setEstudiantes] = useState([]);
  const [año, setAño] = useState("");
  const [estId, setEstId] = useState("");
  const [grupoId, setGrupoId] = useState("");
  const [q, setQ] = useState("");
  const [items, setItems] = useState(null);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const per = await api("/periodos?select=*&order=año.desc,numero", token);
        setPeriodosAll(per || []);
        setAño(String((per || []).find((p) => p.activo)?.año ?? per?.[0]?.año ?? new Date().getFullYear()));
        if (esEst) {
          const e = await api(`/estudiantes?user_id=eq.${userId}&select=*`, token);
          setEstudiantes(e || []); setEstId(e?.[0]?.id || "");
        } else {
          const [e, g] = await Promise.all([api("/estudiantes?select=*&activo=eq.true&order=apellido", token), api("/grupos?select=*,grados(nombre)&order=año.desc,nombre", token)]);
          setEstudiantes(e || []); setGrupos(g || []);
        }
      } catch (e) { setErr(msgErr(e)); }
      setReady(true);
    })();
  }, [token, esEst, userId]); // eslint-disable-line

  const años = [...new Set(periodosAll.map((p) => p.año))];
  const periodos = periodosAll.filter((p) => String(p.año) === año).sort((a, b) => a.numero - b.numero);
  const gruposAño = grupos.filter((g) => String(g.año) === año).sort(cmpGrupo);

  useEffect(() => {
    setItems(null);
    if (!año) return;
    (async () => {
      try {
        if (modo === "est" || esEst) {
          if (!estId) return setItems([]);
          const [notas, mat] = await Promise.all([
            api(`/notas?estudiante_id=eq.${estId}&select=nota,materia_id,periodo_id,materias(nombre),periodos(numero,año)`, token),
            api(`/matriculas?estudiante_id=eq.${estId}&año=eq.${año}&select=grupos(nombre,grados(nombre))`, token),
          ]);
          const est = estudiantes.find((e) => e.id === estId);
          setItems(est ? [{ est, notas: (notas || []).filter((n) => String(n.periodos?.año) === año), grupo: mat?.[0]?.grupos }] : []);
        } else {
          if (!grupoId) return setItems([]);
          const [mats, notas] = await Promise.all([
            api(`/matriculas?grupo_id=eq.${grupoId}&estado=eq.aprobada&select=estudiantes(id,nombre,apellido,tipo_documento,numero_documento)`, token),
            api(`/notas?grupo_id=eq.${grupoId}&select=estudiante_id,nota,materia_id,periodo_id,materias(nombre),periodos(numero,año)`, token),
          ]);
          const g = grupos.find((x) => x.id === grupoId);
          const ests = (mats || []).map((m) => m.estudiantes).filter(Boolean).sort((a, b) => `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`));
          setItems(ests.map((est) => ({ est, grupo: g, notas: (notas || []).filter((n) => n.estudiante_id === est.id && String(n.periodos?.año) === año) })));
        }
      } catch (e) { setErr(msgErr(e)); setItems([]); }
    })();
  }, [año, estId, grupoId, modo, token]); // eslint-disable-line

  const imprimir = () => {
    const prev = document.title;
    document.title = items.length === 1 ? `Boletin ${items[0].est.apellido} ${items[0].est.nombre} ${año}` : `Boletines ${labelGrupo(grupos.find((g) => g.id === grupoId))} ${año}`;
    const restore = () => { document.title = prev; window.removeEventListener("afterprint", restore); };
    window.addEventListener("afterprint", restore);
    window.print();
  };

  if (!ready) return <Loading text="CARGANDO..." />;
  const filtrados = estudiantes.filter((e) => !q || `${e.nombre} ${e.apellido} ${e.numero_documento}`.toLowerCase().includes(q.toLowerCase())).slice(0, 100);

  return (
    <div>
      <style>{`
        .print-portal { display: none; }
        @media print {
          #root { display: none !important; }
          .print-portal { display: block !important; }
          body { background: #fff !important; }
          .print-portal .paper { box-shadow: none !important; border-radius: 0 !important; margin: 0 !important; max-width: none !important; page-break-after: always; break-after: page; }
          .print-portal .paper:last-child { page-break-after: auto; break-after: auto; }
          @page { size: letter; margin: 14mm; }
        }
      `}</style>
      <PageHeader title="BOLETINES" sub={esEst ? "Consulta y descarga tu boletín" : "Genera boletines por estudiante o por grupo completo"}
        right={items && items.length > 0 && <Btn kind="gold" onClick={imprimir} style={{ fontFamily: "'Orbitron',monospace", letterSpacing: 1 }}>🖨️ DESCARGAR PDF</Btn>} />
      {err && <Alert onClose={() => setErr("")}>{err}</Alert>}
      {esEst && !estudiantes.length && <Alert kind="warn">Tu cuenta aún no está vinculada a un estudiante. Pide al administrador que la vincule.</Alert>}
      {!esEst && <Tabs tabs={[{ id: "est", label: "Por estudiante" }, { id: "grupo", label: "Por grupo completo" }]} value={modo} onChange={setModo} />}

      <Card style={{ marginBottom: 18 }}>
        <div className="two-col" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))" }}>
          <Field label="Año lectivo" value={año} onChange={setAño} options={años.length ? años.map((a) => ({ value: String(a), label: String(a) })) : [{ value: año, label: año }]} />
          {!esEst && modo === "est" && (<>
            <Field label="Buscar estudiante" value={q} onChange={setQ} placeholder="Nombre o documento..." />
            <Field label="Estudiante" value={estId} onChange={setEstId} options={[{ value: "", label: "— Seleccionar —" }, ...filtrados.map((e) => ({ value: e.id, label: `${e.apellido} ${e.nombre} · ${e.numero_documento}` }))]} />
          </>)}
          {!esEst && modo === "grupo" && <Field label="Grupo" value={grupoId} onChange={setGrupoId} options={[{ value: "", label: "— Seleccionar —" }, ...gruposAño.map((g) => ({ value: g.id, label: labelGrupo(g) }))]} />}
        </div>
        <div style={{ fontSize: 11, color: C.muted }}>Al pulsar «Descargar PDF» elige <b>Guardar como PDF</b> como destino de impresión.</div>
      </Card>

      {items === null ? <Loading /> : items.length === 0 ? (
        <Empty icon="📄" text={modo === "grupo" && !esEst ? (grupoId ? "ESTE GRUPO NO TIENE ESTUDIANTES APROBADOS" : "SELECCIONA UN GRUPO") : "SELECCIONA UN ESTUDIANTE"} />
      ) : (<>
        <div>{items.map((it) => <Paper key={it.est.id} {...it} periodos={periodos} año={año} />)}</div>
        <PrintPortal>{items.map((it) => <Paper key={it.est.id} {...it} periodos={periodos} año={año} />)}</PrintPortal>
      </>)}
    </div>
  );
}
