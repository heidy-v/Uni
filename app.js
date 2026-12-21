const PRECIOS = {
  gnv: 2.73,
  gasolina: 6.96,
  diesel: 17.83,
  kwh: 0.9
};

const VEHICULOS = [
  {
    id: "ford",
    nombre: "Ford F-150",
    capKg: 900,
    svg: `<svg width="34" height="22" viewBox="0 0 34 22" fill="none"><rect x="2" y="9" width="20" height="8" rx="2" fill="#6d5dfc"/><path d="M22 11h7l3 4v2h-10v-6z" fill="#38bdf8"/><circle cx="9" cy="18" r="3" fill="#1e2235"/><circle cx="27" cy="18" r="3" fill="#1e2235"/></svg>`,
    consumo: {
      urbano: { gnv: 0.2, gasolina: 0.16 },
      interdepartamental: { gasolina: 0.13 }
    }
  },
  {
    id: "tokin",
    nombre: "Tokin 3 t",
    capKg: 3000,
    svg: `<svg width="34" height="22" viewBox="0 0 34 22" fill="none"><rect x="2" y="5" width="19" height="12" rx="2" fill="#16a37f"/><path d="M21 9h8l3 4v4h-11V9z" fill="#34d399"/><circle cx="9" cy="18" r="3" fill="#1e2235"/><circle cx="27" cy="18" r="3" fill="#1e2235"/></svg>`,
    consumo: {
      urbano: { gnv: 0.17, gasolina: 0.14 },
      interdepartamental: { gasolina: 0.11 }
    }
  },
  {
    id: "volvo",
    nombre: "Volvo serie F",
    capKg: 6000,
    svg: `<svg width="34" height="22" viewBox="0 0 34 22" fill="none"><rect x="1" y="4" width="22" height="13" rx="2" fill="#4f8ef7"/><path d="M23 10h6l3 4v3h-9v-7z" fill="#6d5dfc"/><circle cx="8" cy="18" r="3" fill="#1e2235"/><circle cx="27" cy="18" r="3" fill="#1e2235"/></svg>`,
    consumo: {
      urbano: { diesel: 0.35 },
      interdepartamental: { diesel: 0.29 }
    }
  }
];

const DEPTOS = {
  "Santa Cruz": { coords: [-17.7833, -63.1821], km: 475, sinGnv: true },
  "La Paz":     { coords: [-16.4897, -68.1193], km: 380, sinGnv: true },
  "Oruro":      { coords: [-17.9647, -67.106],  km: 230, sinGnv: true },
  "Potosí":     { coords: [-19.5836, -65.7531], km: 530, sinGnv: true },
  "Chuquisaca": { coords: [-19.0333, -65.2627], km: 365, sinGnv: true },
  "Tarija":     { coords: [-21.5355, -64.7296], km: 700, sinGnv: true },
  "Beni":       { coords: [-14.8333, -64.9],    km: 520, sinGnv: true },
  "Pando":      { coords: [-11.0267, -68.7692], km: 1050, sinGnv: true },
  "Cochabamba": { coords: [-17.3935, -66.157],  km: 75,  sinGnv: false }
};

const cbba = [-17.3935, -66.157];
const mapa = L.map("mapa").setView(cbba, 6);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap"
}).addTo(mapa);

let p1 = null;
let p2 = null;
let linea = null;

function limpiarMapa() {
  [p1, p2, linea].forEach((layer) => layer && mapa.removeLayer(layer));
  p1 = p2 = linea = null;
}

function distanciaHaversineKm(a, b) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

function estimarEtaHoras(km, servicio, tramos) {
  if (km <= 0) return 0;
  const velBase = servicio === "interdepartamental" ? 62 : 28;
  const factorLog = 1 + 0.08 * Math.log1p(km / 100);
  return (km / velBase) * factorLog * tramos;
}

mapa.on("click", (e) => {
  if (document.getElementById("servicio").value !== "urbano") return;
  const pt = [e.latlng.lat, e.latlng.lng];

  if (!p1) {
    p1 = L.marker(pt).addTo(mapa).bindPopup("Origen").openPopup();
    document.getElementById("textoMapa").textContent = "Ahora haz clic en el Destino";
  } else if (!p2) {
    p2 = L.marker(pt).addTo(mapa).bindPopup("Destino").openPopup();
    linea = L.polyline([p1.getLatLng(), p2.getLatLng()], { color: "#6d5dfc", weight: 4 }).addTo(mapa);
    const km = (distanciaHaversineKm([p1.getLatLng().lat, p1.getLatLng().lng], pt) * 1.2).toFixed(1);
    document.getElementById("distancia").value = Math.max(1, km);
    document.getElementById("textoMapa").textContent = "Clic 1 = Origen · Clic 2 = Destino";
    calcular();
  } else {
    limpiarMapa();
    p1 = L.marker(pt).addTo(mapa).bindPopup("Origen").openPopup();
    document.getElementById("textoMapa").textContent = "Ahora haz clic en el Destino";
  }
});

const selServicio = document.getElementById("servicio");
const cajaDepto = document.getElementById("cajaDepto");
const selDepto = document.getElementById("departamento");

selServicio.addEventListener("change", () => {
  const inter = selServicio.value === "interdepartamental";
  cajaDepto.classList.toggle("oculto", !inter);
  limpiarMapa();
  if (inter) {
    actualizarDepto();
  } else {
    document.getElementById("textoMapa").textContent = "Clic 1 = Origen · Clic 2 = Destino";
    mapa.setView(cbba, 12);
    document.getElementById("distancia").value = 10;
    calcular();
  }
});

selDepto.addEventListener("change", actualizarDepto);

function actualizarDepto() {
  limpiarMapa();
  const d = DEPTOS[selDepto.value];
  p1 = L.marker(cbba).addTo(mapa).bindPopup("Cochabamba");
  p2 = L.marker(d.coords).addTo(mapa).bindPopup(selDepto.value);
  linea = L.polyline([cbba, d.coords], { color: "#6d5dfc", weight: 4 }).addTo(mapa);
  mapa.fitBounds(linea.getBounds(), { padding: [25, 25] });
  document.getElementById("textoMapa").textContent = `Cochabamba → ${selDepto.value}`;
  document.getElementById("distancia").value = d.km;
  calcular();
}

document.getElementById("btnCalcular").addEventListener("click", calcular);
document.getElementById("btnLimpiar").addEventListener("click", () => {
  limpiarMapa();
  document.getElementById("distancia").value = selServicio.value === "interdepartamental" ? 475 : 10;
  calcular();
});

["pesoQ", "bultos", "distancia", "combustible", "idaVuelta"].forEach((id) => {
  document.getElementById(id).addEventListener("change", calcular);
});

function calcular() {
  const servicio = selServicio.value;
  const pesoQ = Math.max(1, parseFloat(document.getElementById("pesoQ").value) || 6000);
  const bultos = Math.max(1, parseInt(document.getElementById("bultos").value, 10) || 1);
  const km = Math.max(0.5, parseFloat(document.getElementById("distancia").value) || 10);
  const combSel = document.getElementById("combustible").value;
  const multTramos = document.getElementById("idaVuelta").checked ? 2 : 1;
  const depto = servicio === "interdepartamental" ? DEPTOS[selDepto.value] : null;

  const filas = VEHICULOS.map((v) => {
    const viajes = Math.max(1, Math.ceil(pesoQ / v.capKg));
    const tramos = viajes * multTramos;
    const kmTotal = km * tramos;
    const tablaCons = v.consumo[servicio];

    let tipoComb = "Diésel";
    let unidad = "L";
    let consumo = 0;
    let costo = 0;

    if (tablaCons.diesel) {
      consumo = kmTotal * tablaCons.diesel;
      costo = consumo * PRECIOS.diesel;
    } else {
      const puedeGnv = Boolean(tablaCons.gnv) && !(depto && depto.sinGnv) && km <= 130;
      const usarGnv = combSel === "gnv" ? puedeGnv : combSel === "auto" ? puedeGnv : false;

      if (usarGnv) {
        tipoComb = "GNV";
        unidad = "m³";
        consumo = kmTotal * tablaCons.gnv;
        costo = consumo * PRECIOS.gnv;
      } else {
        tipoComb = "Gasolina";
        unidad = "L";
        consumo = kmTotal * tablaCons.gasolina;
        costo = consumo * PRECIOS.gasolina;
      }
    }

    return { ...v, viajes, tramos, tipoComb, unidad, consumo, costo, eta: estimarEtaHoras(km, servicio, tramos) };
  });

  const mejor = [...filas].sort((a, b) => a.costo - b.costo)[0];

  document.getElementById("outVehiculo").textContent = mejor.nombre;
  document.getElementById("outViajes").textContent = `${mejor.viajes} (${mejor.tramos} tr.)`;
  document.getElementById("outConsumo").textContent = `${mejor.consumo.toFixed(1)} ${mejor.unidad}`;
  document.getElementById("outEta").textContent = `${mejor.eta.toFixed(1)} h`;
  document.getElementById("outCosto").textContent = `Bs ${mejor.costo.toFixed(2)}`;

  const modoTexto = multTramos === 2 ? "ida y vuelta" : "solo ida";
  document.getElementById("outExplicacion").textContent =
    `Para Q = ${pesoQ.toLocaleString("es-BO")} kg (${bultos} bultos) en ${km} km (${modoTexto}), conviene ${mejor.nombre} con ${mejor.tipoComb}.`;

  const aviso = document.getElementById("aviso");
  if (pesoQ > 6000) {
    aviso.textContent = "La carga supera los 6.000 kg (máximo del Volvo): se requieren múltiples viajes.";
    aviso.classList.remove("oculto");
  } else if (servicio === "interdepartamental" && km > 130) {
    aviso.textContent = "En rutas interdepartamentales largas no aplica GNV; se evalúa gasolina o diésel.";
    aviso.classList.remove("oculto");
  } else {
    aviso.classList.add("oculto");
  }

  const tarjetas = document.getElementById("tarjetasVehiculos");
  tarjetas.innerHTML = "";
  filas.forEach((f) => {
    const esOptimo = f.nombre === mejor.nombre;
    const div = document.createElement("article");
    div.className = `vehiculo-card ${esOptimo ? "optimo" : ""}`;
    div.innerHTML = `
      <div class="vehiculo-top">
        ${f.svg}
        <span class="badge ${esOptimo ? "" : "off"}">x = ${esOptimo ? 1 : 0}</span>
      </div>
      <strong>${f.nombre}</strong>
      <small>Cap. ${f.capKg.toLocaleString("es-BO")} kg · ${f.viajes} viaje(s)</small>
      <strong>Bs ${f.costo.toFixed(2)}</strong>
    `;
    tarjetas.appendChild(div);
  });

  const tbody = document.getElementById("cuerpoTabla");
  tbody.innerHTML = "";
  filas.forEach((f) => {
    const xi = f.nombre === mejor.nombre ? 1 : 0;
    const tr = document.createElement("tr");
    if (xi === 1) tr.className = "mejor";
    tr.innerHTML = `
      <td>${f.nombre}</td>
      <td>${f.capKg.toLocaleString("es-BO")} kg</td>
      <td>${f.viajes}</td>
      <td><strong>${xi}</strong></td>
      <td>${f.tipoComb}</td>
      <td>Bs ${f.costo.toFixed(2)}</td>
    `;
    tbody.appendChild(tr);
  });

  const kwhInicial = 121.92;
  const kwhFinal = 85.44;
  const ahorroBsMes = (kwhInicial - kwhFinal) * PRECIOS.kwh;
  const ahorroBsAnio = ahorroBsMes * 12;
  document.getElementById("outElectricidad").textContent =
    `${kwhInicial.toFixed(2)} → ${kwhFinal.toFixed(2)} kWh/mes · Ahorro: Bs ${ahorroBsMes.toFixed(2)}/mes (≈ Bs ${ahorroBsAnio.toFixed(2)}/año).`;
}

window.addEventListener("load", () => {
  setTimeout(() => {
    mapa.invalidateSize();
    actualizarDepto();
  }, 250);
});

window.addEventListener("resize", () => {
  mapa.invalidateSize();
});