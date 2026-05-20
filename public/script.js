// ─── Constantes ───────────────────────────────────────────────────────────────
const categories     = ["Lácteos","Carnes","Frutas","Verduras","Panadería","Bebidas","Abarrotes","Congelados","Otros"];
const units          = ["pieza","kg","g","litro","ml","paquete"];
const locations      = ["Refrigerador","Congelador","Alacena","Bodega","Cocina"];
const inventoryStates= ["Disponible","Consumido","Donado","Desechado","Caducado"];

let foods     = [];
let inventory = [];
let detectedProducts = [];
let foodModal, inventoryModal;

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", async () => {
  foodModal      = new bootstrap.Modal(document.getElementById("foodModal"));
  inventoryModal = new bootstrap.Modal(document.getElementById("inventoryModal"));
  fillStaticSelects();
  bindEvents();
  await loadData();
  renderAll();
});

// ─── API helpers ──────────────────────────────────────────────────────────────
async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

async function loadData() {
  [foods, inventory] = await Promise.all([
    apiFetch("/api/alimentos"),
    apiFetch("/api/inventario")
  ]);
}

// ─── Selects estáticos ────────────────────────────────────────────────────────
function fillStaticSelects() {
  fillOptions(document.getElementById("foodCategory"),          categories);
  fillOptions(document.getElementById("foodUnit"),              units);
  fillOptions(document.getElementById("inventoryUnit"),         units);
  fillOptions(document.getElementById("inventoryLocation"),     locations);
  fillOptions(document.getElementById("inventoryStatus"),       inventoryStates);
  fillOptions(document.getElementById("foodCategoryFilter"),    categories, true, "Todas las categorías");
  fillOptions(document.getElementById("inventoryStateFilter"),  inventoryStates, true, "Todos los estados");
  fillOptions(document.getElementById("inventoryLocationFilter"),locations, true, "Todas las ubicaciones");
}

function fillOptions(select, items, keepFirst = false, firstText = "") {
  select.innerHTML = keepFirst ? `<option value="">${firstText}</option>` : "";
  items.forEach(item => {
    const o = document.createElement("option");
    o.value = o.textContent = item;
    select.appendChild(o);
  });
}

// ─── Eventos ──────────────────────────────────────────────────────────────────
function bindEvents() {
  document.querySelectorAll("[data-section]").forEach(b =>
    b.addEventListener("click", () => showSection(b.dataset.section)));
  document.querySelectorAll("[data-go]").forEach(b =>
    b.addEventListener("click", () => showSection(b.dataset.go)));
  document.querySelectorAll("[data-open-food]").forEach(b =>
    b.addEventListener("click", openNewFoodModal));
  document.querySelectorAll("[data-open-inventory]").forEach(b =>
    b.addEventListener("click", openNewInventoryModal));

  document.getElementById("btnNewFood").addEventListener("click", openNewFoodModal);
  document.getElementById("btnNewInventory").addEventListener("click", openNewInventoryModal);
  document.getElementById("foodForm").addEventListener("submit", saveFoodFromForm);
  document.getElementById("inventoryForm").addEventListener("submit", saveInventoryFromForm);
  document.getElementById("foodSearch").addEventListener("input", renderFoodsTable);
  document.getElementById("foodCategoryFilter").addEventListener("change", renderFoodsTable);
  document.getElementById("inventoryStateFilter").addEventListener("change", renderInventoryTable);
  document.getElementById("inventoryLocationFilter").addEventListener("change", renderInventoryTable);
  document.getElementById("inventoryFood").addEventListener("change", handleInventoryFoodChange);
  document.getElementById("inventoryPurchaseDate").addEventListener("change", suggestInventoryExpiration);
  document.getElementById("ticketImage").addEventListener("change", previewTicketImage);
  document.getElementById("btnAnalyzeTicket").addEventListener("click", analyzeTicket);
  document.getElementById("btnConfirmDetected").addEventListener("click", confirmDetectedProducts);
  document.getElementById("btnGenerateRecipes").addEventListener("click", generateRecipes);
}

// ─── Navegación ───────────────────────────────────────────────────────────────
function showSection(sectionId) {
  document.querySelectorAll(".app-section").forEach(s => s.classList.remove("active"));
  document.querySelectorAll("[data-section]").forEach(b =>
    b.classList.toggle("active", b.dataset.section === sectionId));
  document.getElementById(sectionId).classList.add("active");
  document.getElementById("sectionTitle").textContent = getSectionTitle(sectionId);
  renderAll();
}

function getSectionTitle(id) {
  return { dashboard:"Dashboard", alimentos:"Alimentos", inventario:"Inventario",
           tickets:"Tickets con IA", recetas:"Recetas IA", estadisticas:"Estadísticas" }[id] || "SmartFood";
}

// ─── Render ───────────────────────────────────────────────────────────────────
function renderAll() {
  renderFoodSelect();
  renderFoodsTable();
  renderInventoryTable();
  renderDashboard();
  renderStats();
}

function renderFoodSelect() {
  const select = document.getElementById("inventoryFood");
  select.innerHTML = '<option value="">Selecciona un alimento</option>';
  foods.filter(f => f.status === "Activo").forEach(f => {
    const o = document.createElement("option");
    o.value = f.id; o.textContent = `${f.name} (${f.unit})`;
    select.appendChild(o);
  });
}

function renderFoodsTable() {
  const tbody    = document.getElementById("foodsTableBody");
  const search   = normalizeText(document.getElementById("foodSearch").value);
  const category = document.getElementById("foodCategoryFilter").value;
  const filtered = foods.filter(f =>
    normalizeText(f.name).includes(search) && (!category || f.category === category));

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No hay alimentos con esos filtros.</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map(f => `
    <tr>
      <td>${f.id}</td><td><strong>${f.name}</strong></td><td>${f.category}</td>
      <td>${f.unit}</td><td>${f.days}</td><td>${statusBadge(f.status)}</td>
      <td><div class="table-actions">
        <button class="btn btn-sm btn-outline-success" onclick="editFood(${f.id})"><i class="bi bi-pencil"></i></button>
        <button class="btn btn-sm btn-outline-danger"  onclick="deleteFood(${f.id})"><i class="bi bi-trash"></i></button>
      </div></td>
    </tr>`).join("");
}

// ─── CRUD Alimentos ───────────────────────────────────────────────────────────
function openNewFoodModal() {
  document.getElementById("foodForm").reset();
  document.getElementById("foodId").value = "";
  document.getElementById("foodStatus").value = "Activo";
  document.getElementById("foodModalTitle").textContent = "Crear alimento";
  foodModal.show();
}

function editFood(id) {
  const f = foods.find(x => x.id === id); if (!f) return;
  document.getElementById("foodId").value       = f.id;
  document.getElementById("foodName").value     = f.name;
  document.getElementById("foodCategory").value = f.category;
  document.getElementById("foodUnit").value     = f.unit;
  document.getElementById("foodDays").value     = f.days;
  document.getElementById("foodStatus").value   = f.status;
  document.getElementById("foodModalTitle").textContent = "Editar alimento";
  foodModal.show();
}

async function saveFoodFromForm(event) {
  event.preventDefault();
  const id = Number(document.getElementById("foodId").value);
  const data = {
    name:     document.getElementById("foodName").value.trim(),
    category: document.getElementById("foodCategory").value,
    unit:     document.getElementById("foodUnit").value,
    days:     Number(document.getElementById("foodDays").value),
    status:   document.getElementById("foodStatus").value
  };
  try {
    if (id) await apiFetch(`/api/alimentos/${id}`, { method:"PUT",  body: JSON.stringify(data) });
    else    await apiFetch("/api/alimentos",        { method:"POST", body: JSON.stringify(data) });
    await loadData(); foodModal.hide(); renderAll();
  } catch (err) { alert("Error al guardar: " + err.message); }
}

async function deleteFood(id) {
  if (!confirm("¿Eliminar este alimento?")) return;
  try {
    await apiFetch(`/api/alimentos/${id}`, { method: "DELETE" });
    await loadData(); renderAll();
  } catch (err) { alert("Error al eliminar: " + err.message); }
}

// ─── CRUD Inventario ──────────────────────────────────────────────────────────
function renderInventoryTable() {
  const tbody    = document.getElementById("inventoryTableBody");
  const state    = document.getElementById("inventoryStateFilter").value;
  const location = document.getElementById("inventoryLocationFilter").value;
  const filtered = inventory.filter(i =>
    (!state || i.status === state) && (!location || i.location === location));

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="10" class="empty-state">No hay productos con esos filtros.</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map(item => {
    const food = getFood(item.foodId);
    const exp  = getExpirationInfo(item.expirationDate);
    return `<tr>
      <td>${item.id}</td>
      <td><strong>${food ? food.name : item.foodName || "—"}</strong></td>
      <td>${formatQuantity(item.quantity)} ${item.unit}</td>
      <td>${formatDate(item.purchaseDate)}</td>
      <td>${formatDate(item.expirationDate)}</td>
      <td>${item.location}</td>
      <td>
        <select class="form-select form-select-sm" onchange="changeInventoryStatus(${item.id}, this.value)">
          ${inventoryStates.map(s => `<option value="${s}" ${item.status===s?"selected":""}>${s}</option>`).join("")}
        </select>
      </td>
      <td>${originBadge(item.origin)}</td>
      <td>${expirationBadge(exp)}</td>
      <td><div class="table-actions">
        <button class="btn btn-sm btn-outline-success" onclick="editInventory(${item.id})"><i class="bi bi-pencil"></i></button>
        <button class="btn btn-sm btn-outline-danger"  onclick="deleteInventory(${item.id})"><i class="bi bi-trash"></i></button>
      </div></td>
    </tr>`;
  }).join("");
}

function openNewInventoryModal() {
  document.getElementById("inventoryForm").reset();
  document.getElementById("inventoryId").value          = "";
  document.getElementById("inventoryPurchaseDate").value = todayString();
  document.getElementById("inventoryStatus").value      = "Disponible";
  document.getElementById("inventoryOrigin").value      = "Manual";
  document.getElementById("inventoryModalTitle").textContent = "Agregar producto al inventario";
  inventoryModal.show();
}

function editInventory(id) {
  const item = inventory.find(x => x.id === id); if (!item) return;
  document.getElementById("inventoryId").value             = item.id;
  document.getElementById("inventoryFood").value           = item.foodId;
  document.getElementById("inventoryQuantity").value       = item.quantity;
  document.getElementById("inventoryUnit").value           = item.unit;
  document.getElementById("inventoryPurchaseDate").value   = item.purchaseDate;
  document.getElementById("inventoryExpirationDate").value = item.expirationDate;
  document.getElementById("inventoryLocation").value       = item.location;
  document.getElementById("inventoryStatus").value         = item.status;
  document.getElementById("inventoryOrigin").value         = item.origin;
  document.getElementById("inventoryModalTitle").textContent = "Editar registro de inventario";
  inventoryModal.show();
}

async function saveInventoryFromForm(event) {
  event.preventDefault();
  const id   = Number(document.getElementById("inventoryId").value);
  const data = {
    foodId:         Number(document.getElementById("inventoryFood").value),
    quantity:       Number(document.getElementById("inventoryQuantity").value),
    unit:           document.getElementById("inventoryUnit").value,
    purchaseDate:   document.getElementById("inventoryPurchaseDate").value,
    expirationDate: document.getElementById("inventoryExpirationDate").value,
    location:       document.getElementById("inventoryLocation").value,
    status:         document.getElementById("inventoryStatus").value,
    origin:         document.getElementById("inventoryOrigin").value
  };
  try {
    if (id) await apiFetch(`/api/inventario/${id}`, { method:"PUT",  body: JSON.stringify(data) });
    else    await apiFetch("/api/inventario",        { method:"POST", body: JSON.stringify(data) });
    await loadData(); inventoryModal.hide(); renderAll();
  } catch (err) { alert("Error al guardar: " + err.message); }
}

async function changeInventoryStatus(id, status) {
  try {
    await apiFetch(`/api/inventario/${id}/estado`, { method:"PATCH", body: JSON.stringify({ status }) });
    await loadData(); renderAll();
  } catch (err) { alert("Error: " + err.message); }
}

async function deleteInventory(id) {
  if (!confirm("¿Eliminar este registro del inventario?")) return;
  try {
    await apiFetch(`/api/inventario/${id}`, { method:"DELETE" });
    await loadData(); renderAll();
  } catch (err) { alert("Error al eliminar: " + err.message); }
}

function handleInventoryFoodChange() {
  const food = getFood(Number(document.getElementById("inventoryFood").value));
  if (food) document.getElementById("inventoryUnit").value = food.unit;
  suggestInventoryExpiration();
}

function suggestInventoryExpiration() {
  const food = getFood(Number(document.getElementById("inventoryFood").value));
  const date = document.getElementById("inventoryPurchaseDate").value;
  if (!food || !date) return;
  document.getElementById("inventoryExpirationDate").value = addDays(date, Number(food.days) || 1);
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
function renderDashboard() {
  const available = inventory.filter(i => i.status === "Disponible");
  const soon      = available.filter(i => { const d = daysUntil(i.expirationDate); return d >= 0 && d <= 3; });
  const expired   = inventory.filter(i => i.status === "Caducado" || daysUntil(i.expirationDate) < 0);
  const consumed  = inventory.filter(i => i.status === "Consumido").length;
  const savings   = consumed * 35 + inventory.filter(i => i.status === "Donado").length * 20;

  document.getElementById("metricFoods").textContent     = foods.length;
  document.getElementById("metricInventory").textContent = inventory.length;
  document.getElementById("metricSoon").textContent      = soon.length;
  document.getElementById("metricExpired").textContent   = expired.length;
  document.getElementById("metricSavings").textContent   = money(savings);

  renderExpirationAlerts(available);
  renderAiRecommendation(soon);
}

function renderExpirationAlerts(items) {
  const container = document.getElementById("expirationAlerts");
  const ordered   = [...items].sort((a,b) => daysUntil(a.expirationDate)-daysUntil(b.expirationDate)).slice(0,6);
  if (!ordered.length) { container.innerHTML = '<div class="empty-panel">No hay alertas activas.</div>'; return; }
  container.innerHTML = ordered.map(item => {
    const food  = getFood(item.foodId);
    const days  = daysUntil(item.expirationDate);
    const color = days <= 0 ? "red" : days <= 3 ? "yellow" : "green";
    const label = days < 0 ? `Caducó hace ${Math.abs(days)} día(s)` : days === 0 ? "Caduca hoy" : `Caduca en ${days} día(s)`;
    return `<div class="expiration-item ${color}">
      <div><strong>${food ? food.name : item.foodName || "—"}</strong>
        <div class="muted-text">${formatQuantity(item.quantity)} ${item.unit} en ${item.location}</div>
      </div>
      <span class="badge ${color==="red"?"text-bg-danger":color==="yellow"?"text-bg-warning":"text-bg-success"}">${label}</span>
    </div>`;
  }).join("");
}

function renderAiRecommendation(soonItems) {
  const names = soonItems.map(i => getFood(i.foodId)?.name || i.foodName).filter(Boolean).slice(0,3);
  document.getElementById("aiRecommendation").textContent = names.length
    ? `La IA recomienda consumir primero ${names.join(", ")} para evitar desperdicio.`
    : "La IA no detecta productos urgentes, pero recomienda revisar el inventario cada semana.";
}

// ─── Tickets ──────────────────────────────────────────────────────────────────
function previewTicketImage(event) {
  const file    = event.target.files[0];
  const preview = document.getElementById("ticketPreview");
  if (!file) { preview.innerHTML = '<i class="bi bi-image"></i><span>Vista previa del ticket</span>'; return; }
  const reader  = new FileReader();
  reader.onload = () => { preview.innerHTML = `<img src="${reader.result}" alt="Ticket">`; };
  reader.readAsDataURL(file);
}

function analyzeTicket() {
  const loading  = document.getElementById("ticketLoading");
  const btn      = document.getElementById("btnAnalyzeTicket");
  const confirmB = document.getElementById("btnConfirmDetected");
  loading.classList.remove("d-none"); btn.disabled = true; confirmB.disabled = true;
  setTimeout(() => {
    detectedProducts = [
      buildDetectedProduct("Leche entera",1,"litro","Lácteos"),
      buildDetectedProduct("Pan blanco",  1,"paquete","Panadería"),
      buildDetectedProduct("Queso panela",1,"pieza","Lácteos"),
      buildDetectedProduct("Manzana",     6,"pieza","Frutas")
    ];
    renderDetectedProducts();
    loading.classList.add("d-none"); btn.disabled = false; confirmB.disabled = false;
  }, 1000);
}

function buildDetectedProduct(name, quantity, unit, category) {
  const existing = foods.find(f => normalizeText(f.name) === normalizeText(name));
  const days     = existing ? existing.days : defaultDaysByCategory(category);
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random()),
    name, quantity, unit, category,
    exists: Boolean(existing), foodId: existing?.id || null,
    suggestedExpiration: addDays(todayString(), days), confirmed: true
  };
}

function renderDetectedProducts() {
  document.getElementById("detectedTableBody").innerHTML = detectedProducts.map(p => `
    <tr>
      <td><strong>${p.name}</strong></td><td>${p.quantity}</td><td>${p.unit}</td><td>${p.category}</td>
      <td>${p.exists ? '<span class="badge text-bg-success">Sí</span>' : '<span class="badge text-bg-secondary">No</span>'}</td>
      <td>${p.exists ? "Agregar al inventario" : "Crear alimento y agregar"}</td>
      <td><input type="date" class="form-control form-control-sm" value="${p.suggestedExpiration}"
          onchange="updateDetectedExpiration('${p.id}', this.value)"></td>
      <td class="text-center"><input class="form-check-input" type="checkbox" checked
          onchange="updateDetectedConfirm('${p.id}', this.checked)"></td>
    </tr>`).join("");
}

function updateDetectedExpiration(id, value) {
  detectedProducts = detectedProducts.map(p => p.id===id ? {...p, suggestedExpiration:value} : p);
}
function updateDetectedConfirm(id, checked) {
  detectedProducts = detectedProducts.map(p => p.id===id ? {...p, confirmed:checked} : p);
}

async function confirmDetectedProducts() {
  const selected = detectedProducts.filter(p => p.confirmed);
  if (!selected.length) { showTicketAlert("Selecciona al menos un producto.", "warning"); return; }
  try {
    for (const p of selected) {
      let foodId = p.foodId;
      if (!foodId) {
        const created = await apiFetch("/api/alimentos", { method:"POST", body: JSON.stringify({
          name: p.name, category: p.category, unit: p.unit,
          days: defaultDaysByCategory(p.category), status: "Activo"
        })});
        foodId = created.id;
      }
      await apiFetch("/api/inventario", { method:"POST", body: JSON.stringify({
        foodId, quantity: p.quantity, unit: p.unit,
        purchaseDate: todayString(), expirationDate: p.suggestedExpiration,
        location: p.category==="Congelados"?"Congelador":p.category==="Abarrotes"?"Alacena":"Refrigerador",
        status: "Disponible", origin: "Ticket IA"
      })});
    }
    await loadData();
    detectedProducts = [];
    document.getElementById("detectedTableBody").innerHTML =
      '<tr><td colspan="8" class="empty-state">Productos agregados correctamente.</td></tr>';
    document.getElementById("btnConfirmDetected").disabled = true;
    showTicketAlert("Productos agregados al inventario.", "success");
    renderAll();
  } catch (err) { showTicketAlert("Error: " + err.message, "danger"); }
}

function showTicketAlert(message, type) {
  document.getElementById("ticketAlert").innerHTML = `
    <div class="alert alert-${type} alert-dismissible fade show" role="alert">
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    </div>`;
}

// ─── Recetas IA ───────────────────────────────────────────────────────────────
async function generateRecipes() {
  const btn = document.getElementById("btnGenerateRecipes");
  const resultsContainer = document.getElementById("recipeResults");

  const availableItems = inventory
    .filter(i => i.status === "Disponible")
    .map(i => {
      const food = getFood(i.foodId);
      return food ? { name: food.name, quantity: i.quantity, unit: i.unit, expirationDays: daysUntil(i.expirationDate) } : null;
    }).filter(Boolean);

  if (!availableItems.length) {
    resultsContainer.innerHTML = '<div class="empty-panel">No hay alimentos disponibles en el inventario.</div>';
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Generando con IA...';
  resultsContainer.innerHTML = '<div class="empty-panel"><span class="spinner-border spinner-border-sm text-success me-2"></span>La IA está creando recetas con tu inventario…</div>';

  try {
    const data = await apiFetch("/api/recipes/generate", {
      method:"POST", body: JSON.stringify({ inventory: availableItems })
    });
    const html = data.recipes
      .split(/\n(?=\d+\.|#{1,3} |\*\*Receta)/)
      .filter(b => b.trim())
      .map(block => {
        const lines = block.trim().split("\n");
        const title = lines[0].replace(/^#+\s*|^\d+\.\s*|\*\*/g,"").replace(/\*\*$/,"").trim();
        const body  = lines.slice(1).join("<br>")
          .replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>");
        return `<article class="recipe-card">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
            <h4>${title || "Receta sugerida"}</h4>
            <span class="badge text-bg-success">IA Real</span>
          </div>
          <div class="muted-text">${body || block}</div>
        </article>`;
      }).join("");
    resultsContainer.innerHTML = html || `<article class="recipe-card"><p>${data.recipes}</p></article>`;
  } catch (err) {
    resultsContainer.innerHTML = `<div class="empty-panel text-danger"><i class="bi bi-exclamation-triangle me-1"></i>${err.message}</div>`;
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-magic"></i> Generar recetas con productos próximos a caducar';
  }
}

// ─── Estadísticas ─────────────────────────────────────────────────────────────
function renderStats() {
  const consumed  = inventory.filter(i => i.status==="Consumido").length;
  const discarded = inventory.filter(i => i.status==="Desechado").length;
  const donated   = inventory.filter(i => i.status==="Donado").length;
  const expired   = inventory.filter(i => i.status==="Caducado"||daysUntil(i.expirationDate)<0).length;
  const useful    = consumed + donated + inventory.filter(i => i.status==="Disponible"&&daysUntil(i.expirationDate)>=0).length;
  const usage     = inventory.length ? Math.round((useful/inventory.length)*100) : 0;
  const savings   = consumed*35 + donated*20;

  document.getElementById("statConsumed").textContent  = consumed;
  document.getElementById("statDiscarded").textContent = discarded;
  document.getElementById("statDonated").textContent   = donated;
  document.getElementById("statExpired").textContent   = expired;
  document.getElementById("statUsage").textContent     = `${usage}%`;
  document.getElementById("statSavings").textContent   = money(savings);
  renderRiskBars();
}

function renderRiskBars() {
  const riskCats  = ["Lácteos","Frutas","Verduras","Panadería","Carnes"];
  const container = document.getElementById("riskBars");
  container.innerHTML = riskCats.map(cat => {
    const items   = inventory.filter(i => getFood(i.foodId)?.category===cat && i.status==="Disponible");
    const urgent  = items.filter(i => daysUntil(i.expirationDate)<=3).length;
    const pct     = items.length ? Math.min(100,Math.round((urgent/items.length)*100)) : simulatedRisk(cat);
    const color   = pct>=70?"bg-danger":pct>=40?"bg-warning":"bg-success";
    return `<div>
      <div class="risk-label"><span>${cat}</span><span>${pct}%</span></div>
      <div class="progress" role="progressbar">
        <div class="progress-bar ${color}" style="width:${pct}%"></div>
      </div>
    </div>`;
  }).join("");
}

// ─── Utilidades ───────────────────────────────────────────────────────────────
function getFood(id) { return foods.find(f => f.id === Number(id)); }

function getExpirationInfo(dateString) {
  const d = daysUntil(dateString);
  if (d < 0)  return { label:"Caducado",           type:"danger"  };
  if (d === 0)return { label:"Caduca hoy",          type:"danger"  };
  if (d <= 3) return { label:"Próximo a caducar",   type:"warning" };
  return              { label:"Vigente",             type:"success" };
}

function expirationBadge(info) { return `<span class="badge text-bg-${info.type}">${info.label}</span>`; }
function statusBadge(s)  { const t=s==="Activo"||s==="Disponible"?"success":s==="Inactivo"?"secondary":"light"; return `<span class="badge text-bg-${t}">${s}</span>`; }
function originBadge(o)  { return o==="Ticket IA" ? '<span class="badge text-bg-warning">Ticket IA</span>' : '<span class="badge text-bg-light">Manual</span>'; }
function priorityBadge(p){ const t=p==="Alta"?"danger":p==="Media"?"warning":"success"; return `<span class="badge text-bg-${t}">${p}</span>`; }

function todayString() { return toInputDate(new Date()); }
function addDays(dateString, days) { const d=new Date(`${dateString}T00:00:00`); d.setDate(d.getDate()+Number(days)); return toInputDate(d); }
function toInputDate(d)  { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function daysUntil(ds)   { return Math.round((new Date(`${ds}T00:00:00`)-new Date(`${todayString()}T00:00:00`))/86400000); }
function formatDate(ds)  { return new Date(`${ds}T00:00:00`).toLocaleDateString("es-MX",{day:"2-digit",month:"short",year:"numeric"}); }
function formatQuantity(v){ return Number(v).toLocaleString("es-MX",{maximumFractionDigits:2}); }
function money(v)        { return Number(v).toLocaleString("es-MX",{style:"currency",currency:"MXN",maximumFractionDigits:0}); }
function normalizeText(v){ return String(v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim(); }
function uniqueList(items){ return [...new Set(items.filter(Boolean))]; }

function defaultDaysByCategory(cat) {
  return {Lácteos:7,Carnes:3,Frutas:6,Verduras:5,Panadería:4,Bebidas:20,Abarrotes:90,Congelados:60,Otros:10}[cat] || 7;
}
function simulatedRisk(cat) {
  return {Lácteos:65,Frutas:48,Verduras:74,Panadería:58,Carnes:42}[cat] || 20;
}
