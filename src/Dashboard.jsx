import { useState, useEffect } from "react";
import Estudiantes from "./Estudiantes.jsx";
import Inicio from "./Inicio.jsx";
import Matriculas from "./Matriculas.jsx";
import Notas from "./Notas.jsx";
import Boletin from "./Boletin.jsx";
import Configuracion from "./Configuracion.jsx";
import { UIStyles } from "./ui.jsx";

// ── NAV ITEMS ────────────────────────────────────────────────────
const NAV = [
  { id: "dashboard", icon: "⬡", label: "Inicio", roles: ["admin"] },
  { id: "estudiantes", icon: "◈", label: "Estudiantes", roles: ["admin"] },
  { id: "matriculas", icon: "◉", label: "Matrículas", roles: ["admin"] },
  { id: "notas", icon: "◆", label: "Notas", roles: ["admin", "docente"] },
  { id: "boletin", icon: "◎", label: "Boletines", roles: ["admin", "estudiante"] },
  { id: "configuracion", icon: "◇", label: "Configuración", roles: ["admin"] },
];

// ── COMING SOON ───────────────────────────────────────────────────
function ComingSoon({ label }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: 300, color: "rgba(255,255,255,0.2)", fontFamily: "'Orbitron',monospace", fontSize: 13, letterSpacing: 2 }}>
      <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.4 }}>◈</div>
      <div>{label.toUpperCase()}</div>
      <div style={{ fontSize: 10, marginTop: 8, color: "rgba(255,255,255,0.15)" }}>MÓDULO EN CONSTRUCCIÓN</div>
    </div>
  );
}

// ── APP PRINCIPAL ─────────────────────────────────────────────────
export default function Dashboard({ session, onLogout }) {
  const rol = session?.rol || "estudiante";
  const [page, setPage] = useState(rol === "docente" ? "notas" : rol === "estudiante" ? "boletin" : "dashboard");
  const navItems = NAV.filter((n) => n.roles.includes(rol));
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const rolLabel = { admin: "Administrador", docente: "Docente", estudiante: "Estudiante" }[session?.rol] || "Usuario";
  const initials = (session?.email || "U").slice(0, 2).toUpperCase();
  const now = new Date().toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  const renderPage = () => {
    if (!NAV.find((n) => n.id === page)?.roles.includes(rol)) return <ComingSoon label="Sin acceso" />;
    const t = session?.token;
    switch (page) {
      case "dashboard": return <Inicio token={t} onNavigate={setPage} />;
      case "estudiantes": return <Estudiantes token={t} />;
      case "matriculas": return <Matriculas token={t} />;
      case "notas": return <Notas token={t} rol={rol} userId={session?.id} />;
      case "boletin": return <Boletin token={t} rol={rol} userId={session?.id} />;
      case "configuracion": return <Configuracion token={t} />;
      default: return <ComingSoon label={page} />;
    }
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;600;700;900&family=Inter:wght@300;400;500;600&display=swap');
        *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
        body { background: #020d1f; font-family: 'Inter', sans-serif; }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }

        .dash-root {
          min-height: 100vh;
          background: #020d1f;
          display: flex;
          position: relative;
        }

        /* Fondo */
        .dash-bg {
          position: fixed; inset: 0; pointer-events: none; z-index: 0;
          background:
            radial-gradient(ellipse 70% 50% at 0% 0%, rgba(0,50,160,0.25) 0%, transparent 60%),
            radial-gradient(ellipse 50% 40% at 100% 100%, rgba(0,30,100,0.2) 0%, transparent 60%),
            #020d1f;
        }
        .dash-grid {
          position: fixed; inset: 0; pointer-events: none; z-index: 0;
          background-image:
            linear-gradient(rgba(30,100,255,0.04) 1px, transparent 1px),
            linear-gradient(90deg, rgba(30,100,255,0.04) 1px, transparent 1px);
          background-size: 52px 52px;
        }

        /* SIDEBAR */
        .sidebar {
          position: fixed; top: 0; left: 0; bottom: 0;
          width: 220px;
          background: rgba(4,14,36,0.97);
          border-right: 1px solid rgba(30,100,255,0.15);
          display: flex; flex-direction: column;
          z-index: 200;
          backdrop-filter: blur(20px);
          transition: transform 0.3s;
        }

        .sidebar-logo {
          padding: 24px 20px 18px;
          border-bottom: 1px solid rgba(255,255,255,0.05);
        }

        .logo-row {
          display: flex; align-items: center; gap: 10px;
        }

        .logo-hex-sm {
          width: 36px; height: 36px;
          background: linear-gradient(135deg,#0050c8,#1e90ff);
          clip-path: polygon(50% 0%,100% 25%,100% 75%,50% 100%,0% 75%,0% 25%);
          display: flex; align-items: center; justify-content: center;
          font-size: 16px;
          box-shadow: 0 0 12px rgba(30,144,255,0.5);
        }

        .logo-text { font-family: 'Orbitron',monospace; font-size: 15px; font-weight: 900; color: white; letter-spacing: 1px; }
        .logo-text span { color: #ffc800; }
        .logo-sub { font-size: 9px; color: rgba(255,255,255,0.25); letter-spacing: 1.5px; margin-top: 3px; }

        .sidebar-nav { flex: 1; padding: 16px 10px; overflow-y: auto; }

        .nav-btn {
          width: 100%;
          display: flex; align-items: center; gap: 10px;
          padding: 11px 14px;
          border-radius: 9px;
          border: none;
          background: transparent;
          color: rgba(255,255,255,0.45);
          font-size: 13px;
          font-family: 'Inter',sans-serif;
          cursor: pointer;
          margin-bottom: 3px;
          transition: all 0.15s;
          text-align: left;
        }
        .nav-btn:hover { background: rgba(255,255,255,0.05); color: rgba(255,255,255,0.8); }
        .nav-btn.active {
          background: linear-gradient(90deg,rgba(30,144,255,0.2),rgba(30,144,255,0.05));
          border: 1px solid rgba(30,144,255,0.3);
          color: white;
        }
        .nav-icon { font-size: 15px; width: 20px; text-align: center; color: #1e90ff; }

        .sidebar-footer {
          padding: 14px 10px;
          border-top: 1px solid rgba(255,255,255,0.05);
        }

        .user-chip {
          display: flex; align-items: center; gap: 10px;
          padding: 10px 12px;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.06);
          border-radius: 10px;
        }

        .avatar {
          width: 32px; height: 32px; border-radius: 50%;
          background: linear-gradient(135deg,#0050c8,#1e90ff);
          display: flex; align-items: center; justify-content: center;
          font-size: 12px; font-weight: 800; color: white;
          flex-shrink: 0;
        }

        .user-name { font-size: 12px; font-weight: 600; color: white; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .user-role { font-size: 10px; color: rgba(255,255,255,0.3); }

        .logout-btn {
          background: none; border: none; color: rgba(255,255,255,0.25);
          cursor: pointer; font-size: 14px; padding: 4px; transition: color 0.2s;
          margin-left: auto; flex-shrink: 0;
        }
        .logout-btn:hover { color: #ff5252; }

        /* MAIN */
        .main { margin-left: 220px; flex: 1; position: relative; z-index: 1; display: flex; flex-direction: column; }

        /* TOPBAR */
        .topbar {
          background: rgba(4,14,36,0.9);
          border-bottom: 1px solid rgba(30,100,255,0.12);
          padding: 16px 28px;
          display: flex; align-items: center; justify-content: space-between;
          position: sticky; top: 0; z-index: 100;
          backdrop-filter: blur(20px);
        }

        .page-title { font-family: 'Orbitron',monospace; font-size: 18px; font-weight: 900; color: white; letter-spacing: 1px; }
        .page-title span { color: #ffc800; }
        .page-date { font-size: 11px; color: rgba(255,255,255,0.25); margin-top: 3px; letter-spacing: 0.5px; }

        .topbar-right { display: flex; align-items: center; gap: 12px; }

        .role-badge {
          padding: 5px 12px;
          background: rgba(30,144,255,0.1);
          border: 1px solid rgba(30,144,255,0.3);
          border-radius: 99px;
          font-size: 11px;
          font-family: 'Orbitron',monospace;
          color: #1e90ff;
          letter-spacing: 1px;
        }

        .status-indicator {
          display: flex; align-items: center; gap: 6px;
          font-size: 11px; color: rgba(255,255,255,0.25);
        }
        .status-dot-top {
          width: 7px; height: 7px; border-radius: 50%;
          background: #00e676; box-shadow: 0 0 6px #00e676;
          animation: pulse 2s ease-in-out infinite;
        }

        .mobile-btn {
          display: none; background: none; border: none;
          color: rgba(255,255,255,0.6); font-size: 20px; cursor: pointer;
        }

        /* PAGE CONTENT */
        .page-content { padding: 24px 28px; flex: 1; }

        /* OVERLAY mobile */
        .overlay {
          display: none; position: fixed; inset: 0;
          background: rgba(0,0,0,0.6); z-index: 199;
        }

        @media(max-width:900px) {
          .sidebar { transform: translateX(-100%); }
          .sidebar.open { transform: translateX(0); }
          .main { margin-left: 0; }
          .mobile-btn { display: block; }
          .overlay.open { display: block; }
          .page-content { padding: 16px; }
          .topbar { padding: 14px 16px; }
        }

        @media(max-width:700px) {
          .stats-grid { grid-template-columns: repeat(2,1fr) !important; }
          .dash-grid-main { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <div className="dash-root">
        <UIStyles />
        <div className="dash-bg" />
        <div className="dash-grid" />

        {/* Overlay mobile */}
        <div className={`overlay ${sidebarOpen ? "open" : ""}`} onClick={() => setSidebarOpen(false)} />

        {/* SIDEBAR */}
        <nav className={`sidebar ${sidebarOpen ? "open" : ""}`}>
          <div className="sidebar-logo">
            <div className="logo-row">
              <img src="/logo.png" alt="SIGE" style={{ width: 34, height: 39, objectFit: "contain" }} />
              <div>
                <div className="logo-text">SIGE <span>CO</span></div>
                <div className="logo-sub">GESTIÓN EDUCATIVA</div>
              </div>
            </div>
          </div>

          <div className="sidebar-nav">
            {navItems.map(item => (
              <button
                key={item.id}
                className={`nav-btn ${page === item.id ? "active" : ""}`}
                onClick={() => { setPage(item.id); setSidebarOpen(false); }}
              >
                <span className="nav-icon">{item.icon}</span>
                {item.label}
              </button>
            ))}
          </div>

          <div className="sidebar-footer">
            <div className="user-chip">
              <div className="avatar">{initials}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="user-name">{session?.email?.split("@")[0] || "Usuario"}</div>
                <div className="user-role">{rolLabel}</div>
              </div>
              <button className="logout-btn" onClick={onLogout} title="Cerrar sesión">⏻</button>
            </div>
          </div>
        </nav>

        {/* MAIN */}
        <main className="main">
          <div className="topbar">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button className="mobile-btn" onClick={() => setSidebarOpen(true)}>☰</button>
              <div>
                <div className="page-title">
                  {NAV.find(n => n.id === page)?.label?.toUpperCase() || "DASHBOARD"}
                </div>
                <div className="page-date">{now}</div>
              </div>
            </div>
            <div className="topbar-right">
              <div className="status-indicator">
                <div className="status-dot-top" />
                Sistema activo
              </div>
              <div className="role-badge">{rolLabel.toUpperCase()}</div>
            </div>
          </div>

          <div className="page-content">
            {renderPage()}
          </div>
        </main>
      </div>
    </>
  );
}
