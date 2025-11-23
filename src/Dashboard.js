import React, { useEffect, useRef, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
  Polyline,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/* ============================================================
   Stable full dashboard with:
   - Gradient tech sidebar (style C)
   - Stable map (no jitter)
   - Green geofence (clear lines)
   - Animated drone SVG icon (rotates with heading)
   - Route polyline, animals, fires, alerts
   - No autoplay audio/video
   ============================================================ */

/* -------------------- Inject self-contained styles -------------------- */
function installStyles() {
  if (document.getElementById("wld-styles")) return;
  const css = `
  /* Root layout */
  .wld-root { display:flex; height:100vh; width:100vw; font-family: Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial; background: linear-gradient(180deg,#071023 0%, #071a2a 100%); color:#eaf6ff; box-sizing:border-box; }
  /* Sidebar - Gradient Tech */
  .wld-sidebar { width:280px; padding:18px; box-sizing:border-box; background: linear-gradient(180deg, rgba(120,80,255,0.12), rgba(30,120,255,0.06)); border-right:1px solid rgba(255,255,255,0.04); backdrop-filter: blur(8px); display:flex; flex-direction:column; gap:12px; }
  .wld-logo { font-weight:800; font-size:20px; background: linear-gradient(90deg,#c084fc,#60a5fa); -webkit-background-clip:text; color:transparent; }
  .wld-menu { display:flex; flex-direction:column; gap:8px; margin-top:8px; }
  .wld-menu-btn { text-align:left; padding:10px 12px; border-radius:10px; border:1px solid rgba(255,255,255,0.03); background: linear-gradient(90deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01)); color:#e6f3ff; cursor:pointer; transition: all 160ms ease; }
  .wld-menu-btn:hover { transform: translateX(6px); box-shadow: 0 10px 30px rgba(2,6,23,0.6); }
  .wld-operator { margin-top:auto; display:flex; gap:10px; align-items:center; }
  .wld-op-avatar { width:44px; height:44px; border-radius:10px; background: linear-gradient(90deg,#7c3aed,#60a5fa); display:flex; align-items:center; justify-content:center; font-weight:800; color:white; }
  .wld-op-info { font-size:13px; }
  /* Main */
  .wld-main { flex:1; display:flex; flex-direction:column; gap:12px; padding:16px; min-width:0; }
  .wld-topbar { display:flex; justify-content:space-between; align-items:center; gap:12px; }
  .wld-controls { display:flex; gap:8px; align-items:center; }
  .wld-ctrl-btn { padding:8px 12px; border-radius:8px; background: linear-gradient(90deg, rgba(255,255,255,0.03), rgba(255,255,255,0.02)); border:1px solid rgba(255,255,255,0.04); color:#dfefff; cursor:pointer; }
  .wld-3dcard { height:200px; border-radius:12px; overflow:hidden; border:1px solid rgba(255,255,255,0.04); background: linear-gradient(180deg, rgba(255,255,255,0.01), rgba(255,255,255,0.00)); display:flex; gap:12px; padding:12px; box-sizing:border-box; align-items:center; }
  .wld-grid { display:grid; grid-template-columns: 1fr 360px; gap:12px; flex:1; min-height:0; }
  .wld-mapcard { border-radius:12px; overflow:hidden; border:1px solid rgba(255,255,255,0.04); min-height:0; position:relative; }
  .wld-rightpanel { border-radius:12px; padding:12px; box-sizing:border-box; height:100%; background: linear-gradient(180deg, rgba(255,255,255,0.01), rgba(255,255,255,0.00)); border:1px solid rgba(255,255,255,0.02); overflow:auto; }
  .wld-alert { padding:10px; border-radius:10px; margin-bottom:10px; background: linear-gradient(90deg, rgba(255,255,255,0.01), rgba(255,255,255,0.00)); border-left:4px solid #7c3aed; }
  .wld-alert.fire { border-left-color: #3ad66d; } /* green for fires? you can change */
  .wld-small { font-size:12px; color:#cfe9ff; opacity:0.9; }
  .wld-ghost { opacity:0.7; font-size:13px; color:#9fb8d9; }
  .wld-video-placeholder { position:absolute; bottom:16px; left:16px; width:320px; height:180px; border-radius:10px; overflow:hidden; border:1px solid rgba(255,255,255,0.04); background:#05131b; display:flex; align-items:center; justify-content:center; color:#81d4ff; }
  /* drone svg in marker sits in DOM; make sure no default marker icon loaded */
  .leaflet-container { background: rgba(0,0,0,0.02) }
  @media (max-width:1100px){ .wld-grid { grid-template-columns: 1fr 320px } .wld-video-placeholder{ width:280px } .wld-3dcard{ height:160px } }
  @media (max-width:800px){ .wld-sidebar { display:none } .wld-grid{ grid-template-columns: 1fr } .wld-rightpanel{ height:300px } .wld-video-placeholder{ display:none } }
  `;
  const s = document.createElement("style");
  s.id = "wld-styles";
  s.innerHTML = css;
  document.head.appendChild(s);
}

/* -------------------- Helper: center on drone when user requests -------------------- */
function CenterOnDrone({ pos, active }) {
  const map = useMap();
  useEffect(() => {
    if (!map || !pos || !active) return;
    map.flyTo(pos, map.getZoom(), { duration: 0.9 });
  }, [map, pos, active]);
  return null;
}

/* -------------------- Create a DivIcon with an SVG drone that rotates -------------------- */
function createDroneDivIcon(heading = 0, size = 40) {
  // heading in degrees - rotate SVG arrow
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
    <g transform="translate(32,32) rotate(${heading}) translate(-32,-32)">
      <circle cx="32" cy="32" r="12" fill="#60a5fa" opacity="0.95" stroke="#e6f6ff" stroke-width="1.5"/>
      <path d="M32 12 L36 24 L28 24 Z" fill="#fff" opacity="0.95"/>
      <rect x="28" y="24" width="8" height="18" rx="2" fill="#e6f6ff" opacity="0.12"/>
      <g fill="#9be8ff" opacity="0.9">
        <rect x="8" y="6" width="8" height="4" rx="1" transform="rotate(30 12 8)"/>
        <rect x="48" y="6" width="8" height="4" rx="1" transform="rotate(-30 52 8)"/>
      </g>
    </g>
  </svg>
  `;
  return L.divIcon({
    className: "drone-div-icon",
    html: svg,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

/* -------------------- Main Dashboard Component -------------------- */
export default function Dashboard() {
  // inject CSS once
  useEffect(() => installStyles(), []);

  // starting center
  const start = [28.6139, 77.2090];

  // states
  const [dronePos, setDronePos] = useState(start);
  const [heading, setHeading] = useState(0); // degrees for drone icon rotation
  const [route, setRoute] = useState([start]);
  const [showRoute, setShowRoute] = useState(true);
  const [running, setRunning] = useState(true);
  const [alerts, setAlerts] = useState([]);
  const [centerOnDrone, setCenterOnDrone] = useState(false);

  // refs for latest values inside interval
  const droneRef = useRef(dronePos);
  droneRef.current = dronePos;
  const headingRef = useRef(heading);
  headingRef.current = heading;

  const MAX_ROUTE_POINTS = 800;

  // sample animals and fires
  const animals = [
    { id: 1, type: "Tiger", position: [28.72, 77.21] },
    { id: 2, type: "Elephant", position: [28.59, 77.15] },
  ];
  const fires = [{ id: 1, position: [28.64, 77.27], intensity: "High" }];

  // stable movement simulation (small steps, smooth heading)
  useEffect(() => {
    const interval = setInterval(() => {
      if (!running) return;
      const prev = droneRef.current;
      // small random step
      const stepLat = (Math.random() - 0.5) * 0.0035;
      const stepLng = (Math.random() - 0.5) * 0.0035;
      const newLat = prev[0] + stepLat;
      const newLng = prev[1] + stepLng;

      // compute new heading (bearing) in degrees
      const dy = (newLat - prev[0]);
      const dx = (newLng - prev[1]);
      // approximate heading: atan2(dy,dx) convert to degrees and adjust
      let bearing = Math.atan2(dy, dx) * (180 / Math.PI);
      bearing = (bearing + 360) % 360;

      // enforce geofence: clamp within 15 km radius
      const dx0 = newLat - start[0];
      const dy0 = newLng - start[1];
      const distMeters = Math.sqrt(dx0 * dx0 + dy0 * dy0) * 111000;
      let finalLat = newLat;
      let finalLng = newLng;
      if (distMeters > 15000) {
        // pull back toward center smoothly
        finalLat = start[0] + (newLat - start[0]) * 0.45;
        finalLng = start[1] + (newLng - start[1]) * 0.45;
      }

      const newPos = [finalLat, finalLng];
      setDronePos(newPos);
      setHeading(bearing);

      // update route
      setRoute((prevRoute) => {
        const next = [...prevRoute, newPos];
        if (next.length > MAX_ROUTE_POINTS) {
          return next.slice(next.length - MAX_ROUTE_POINTS);
        }
        return next;
      });

      // demo alerts for animals/fires if close
      animals.forEach((a) => {
        const ddx = a.position[0] - newPos[0];
        const ddy = a.position[1] - newPos[1];
        const d = Math.sqrt(ddx * ddx + ddy * ddy) * 111000;
        if (d < 700) {
          // animal near drone → alert
          setAlerts((prev) => [
            { id: Date.now(), type: "Animal Detected", message: `${a.type} near drone (~${Math.round(d)} m)`, time: new Date().toLocaleTimeString() },
            ...prev,
          ]);
        }
      });

      fires.forEach((f) => {
        const ddx = f.position[0] - newPos[0];
        const ddy = f.position[1] - newPos[1];
        const d = Math.sqrt(ddx * ddx + ddy * ddy) * 111000;
        if (d < 900) {
          setAlerts((prev) => [
            { id: Date.now(), type: "Fire Alert", message: `Fire detected near drone (~${Math.round(d)} m)`, time: new Date().toLocaleTimeString() },
            ...prev,
          ]);
        }
      });

      // check drone geofence breach alert
      const centerDx = newPos[0] - start[0];
      const centerDy = newPos[1] - start[1];
      const centerDist = Math.sqrt(centerDx * centerDx + centerDy * centerDy) * 111000;
      if (centerDist > 15000) {
        setAlerts((prev) => {
          if (prev[0] && prev[0].type === "Drone Boundary") return prev;
          return [{ id: Date.now(), type: "Drone Boundary", message: "Drone left 15 km safe zone", time: new Date().toLocaleTimeString() }, ...prev];
        });
      }
    }, 1400);

    return () => clearInterval(interval);
  }, []); // empty deps; uses refs / setters

  // check for animals leaving protected geofence (separate, once per 3s)
  useEffect(() => {
    const interval = setInterval(() => {
      animals.forEach((a) => {
        const dx = a.position[0] - start[0];
        const dy = a.position[1] - start[1];
        const dist = Math.sqrt(dx * dx + dy * dy) * 111000;
        if (dist > 15000) {
          setAlerts((prev) => [{ id: Date.now(), type: "Boundary Breach", message: `${a.type} left protected area`, time: new Date().toLocaleTimeString() }, ...prev]);
        }
      });
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // centerOnDrone auto-reset
  useEffect(() => {
    if (!centerOnDrone) return;
    const t = setTimeout(() => setCenterOnDrone(false), 1200);
    return () => clearTimeout(t);
  }, [centerOnDrone]);

  // controls
  function clearRoute() { setRoute([dronePos]); }
  function toggleRoute() { setShowRoute((s) => !s); }
  function toggleRunning() { setRunning((r) => !r); }

  // custom marker using DivIcon with SVG rotated by heading
  const droneIcon = createDroneDivIcon(Math.round(heading), 48);

  // geofence circle (green line style)
  const geofenceOptions = { color: "#22c55e", weight: 3, dashArray: "6 4", fillColor: "#16a34a", fillOpacity: 0.06 };

  /* -------------------- Render UI -------------------- */
  return (
    <div className="wld-root">
      {/* Sidebar */}
      <aside className="wld-sidebar" aria-label="Main menu">
        <div className="wld-logo">TECHNET COMMAND</div>

        <nav className="wld-menu" aria-label="Primary">
          <button className="wld-menu-btn">Overview</button>
          <button className="wld-menu-btn">Live Map</button>
          <button className="wld-menu-btn">Cameras</button>
          <button className="wld-menu-btn">Analytics</button>
          <button className="wld-menu-btn">Drones</button>
        </nav>

        <div style={{ height: 12 }} />

        <div style={{ display: "flex", gap: 8 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, color: "rgba(230,246,255,0.9)", fontWeight: 700 }}>Region</div>
            <div className="wld-small">Central Reserve</div>
          </div>
          <div style={{ width: 60, textAlign: "right" }}>
            <div style={{ fontSize: 12, color: "#dbeeff", fontWeight: 700 }}>Units</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#9be8ff" }}>03</div>
          </div>
        </div>

        <div style={{ flex: 1 }} />

        <div className="wld-operator">
          <div className="wld-op-avatar">SR</div>
          <div className="wld-op-info">
            <div style={{ fontWeight: 700 }}>Sarthak</div>
            <div className="wld-op-id">Operator • ID: 001</div>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="wld-main">
        {/* Topbar */}
        <div className="wld-topbar">
          <div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>Command Center • Wildlife Surveillance</div>
            <div className="wld-ghost">Monitoring live drone & sensor network</div>
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <div className="wld-controls">
              <button className="wld-ctrl-btn" onClick={toggleRunning}>{running ? "Pause" : "Resume"}</button>
              <button className="wld-ctrl-btn" onClick={toggleRoute}>{showRoute ? "Hide Route" : "Show Route"}</button>
              <button className="wld-ctrl-btn" onClick={clearRoute}>Clear Route</button>
              <button className="wld-ctrl-btn" onClick={() => setCenterOnDrone(true)}>Center</button>
            </div>
          </div>
        </div>

        {/* 3D preview area (placeholder with stats) */}
        <div className="wld-3dcard" aria-label="Drone preview">
          <div className="wld-3d-left" aria-hidden>
            {/* simple animated SVG to represent 3D drone placeholder */}
            <svg width="160" height="160" viewBox="0 0 160 160" style={{ filter: "drop-shadow(0 8px 20px rgba(0,0,0,0.6))" }}>
              <defs>
                <linearGradient id="g1" x1="0" x2="1"><stop offset="0" stopColor="#7c3aed"/><stop offset="1" stopColor="#60a5fa"/></linearGradient>
              </defs>
              <circle cx="80" cy="80" r="46" fill="url(#g1)" opacity="0.95" />
              <g transform={`translate(80,80) rotate(${heading})`}>
                <rect x="-6" y="-34" width="12" height="40" rx="3" fill="#e6f6ff" opacity="0.12" />
                <polygon points="0,-46 10,-28 -10,-28" fill="#fff" />
              </g>
            </svg>
          </div>

          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div><div style={{ fontSize: 16, fontWeight: 800 }}>Drone A1</div><div className="wld-small">Status: <span style={{ color: "#9ff7b2" }}>Online</span></div></div>
              <div style={{ textAlign: "right" }}><div style={{ fontWeight: 800 }}>{dronePos[0].toFixed(4)}, {dronePos[1].toFixed(4)}</div><div className="wld-small">Lat • Lng</div></div>
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <div style={{ flex: 1, padding: 10, borderRadius: 8, background: "linear-gradient(90deg, rgba(255,255,255,0.01), rgba(255,255,255,0.00))", border: "1px solid rgba(255,255,255,0.02)" }}>
                <div className="wld-small">Battery</div><div style={{ fontWeight: 800 }}>78%</div>
              </div>
              <div style={{ flex: 1, padding: 10, borderRadius: 8, background: "linear-gradient(90deg, rgba(255,255,255,0.01), rgba(255,255,255,0.00))", border: "1px solid rgba(255,255,255,0.02)" }}>
                <div className="wld-small">Altitude</div><div style={{ fontWeight: 800 }}>52 m</div>
              </div>
              <div style={{ flex: 1, padding: 10, borderRadius: 8, background: "linear-gradient(90deg, rgba(255,255,255,0.01), rgba(255,255,255,0.00))", border: "1px solid rgba(255,255,255,0.02)" }}>
                <div className="wld-small">Speed</div><div style={{ fontWeight: 800 }}>5.4 m/s</div>
              </div>
            </div>

            <div style={{ marginTop: 10, color: "#9fb8d9", fontSize: 13 }}>Live telemetry · AI detections</div>
          </div>
        </div>

        {/* grid: map + alerts */}
        <div className="wld-grid">
          {/* map card */}
          <div className="wld-mapcard" role="region" aria-label="Live map">
            <MapContainer
              center={dronePos}
              zoom={11}
              minZoom={8}
              maxZoom={16}
              scrollWheelZoom={true}
              wheelDebounceTime={120}
              wheelPxPerZoomLevel={200}
              zoomAnimation={true}
              zoomAnimationDuration={400}
              inertia={true}
              inertiaDeceleration={2500}
              style={{ height: "100%", width: "100%" }}
            >
              <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

              {/* manual center control */}
              <CenterOnDrone pos={dronePos} active={centerOnDrone} />

              {/* geofence: green circle with clear stroke */}
              <Circle center={start} radius={15000} pathOptions={geofenceOptions} />

              {/* drone custom icon */}
              <Marker position={dronePos} icon={droneIcon}>
                <Popup>
                  <div style={{ minWidth: 160 }}>
                    <strong>Drone A1</strong>
                    <div className="wld-small">Lat: {dronePos[0].toFixed(4)}</div>
                    <div className="wld-small">Lng: {dronePos[1].toFixed(4)}</div>
                    <div className="wld-small">Heading: {Math.round(heading)}°</div>
                  </div>
                </Popup>
              </Marker>

              {/* route */}
              {showRoute && route.length > 1 && (
                <Polyline positions={route} pathOptions={{ color: "#60a5fa", weight: 4, opacity: 0.95 }} />
              )}

              {/* animals & fires */}
              {animals.map((a) => (
                <Marker key={a.id} position={a.position}>
                  <Popup>{a.type} detected here</Popup>
                </Marker>
              ))}
              {fires.map((f) => (
                <Marker key={f.id} position={f.position}>
                  <Popup>🔥 Fire - {f.intensity}</Popup>
                </Marker>
              ))}
            </MapContainer>

            {/* small video placeholder (no autoplay) */}
            <div className="wld-video-placeholder">Camera feed disabled (autoplay blocked)</div>
          </div>

          {/* right alerts panel */}
          <aside className="wld-rightpanel" aria-label="Alerts & events">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: "#c7b3ff" }}>Alerts & Events</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="wld-ctrl-btn" onClick={() => setAlerts([])}>Clear</button>
                <button className="wld-ctrl-btn" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Top</button>
              </div>
            </div>

            <div style={{ color: "#9fb8d9", marginBottom: 8 }}>Recent events (most recent first)</div>

            {alerts.length === 0 ? (
              <div className="wld-ghost">No alerts — system nominal</div>
            ) : (
              alerts.map((a) => (
                <div key={a.id} className={`wld-alert ${a.type.includes("Fire") ? "fire" : ""}`}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ fontWeight: 800 }}>{a.type}</div>
                    <div style={{ fontSize: 12, color: "#bcdff4" }}>{a.time}</div>
                  </div>
                  <div style={{ marginTop: 6 }}>{a.message}</div>
                </div>
              ))
            )}

            <div style={{ marginTop: 12 }}>
              <div style={{ fontWeight: 800, color: "#c7b3ff", marginBottom: 6 }}>System Health</div>
              <div className="wld-small">CPU: 31% · Memory: 1.9GB</div>
              <div className="wld-small" style={{ marginTop: 6 }}>Uptime: 00:14:22</div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
