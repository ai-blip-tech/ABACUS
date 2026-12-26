import { loadCatalogReference } from "./catalog.mjs";
import { startLayoutPicker } from "./layout-picker.mjs";
import { promptForPlan } from "./room-layout-prompt.mjs";

const templates = {
  armchair: { name: "Armchair", kind: "chair", width: 800, depth: 800 },
  "coffee-table": { name: "Coffee table", kind: "table", width: 1100, depth: 650 },
  rug: { name: "Rug", kind: "rug", width: 2000, depth: 1400 },
};
const htmlEntities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escape = value => String(value).replace(/[&<>"']/g, character => htmlEntities[character]);
function planSymbolMarkup(type) {
  const olive = "#66745f", dark = "#7c8975", light = "#e7ebe4", seam = "#aab3a5", soft = "#f0ede5";
  const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" class="plan-symbol" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">${body}</svg>`;
  const footprint = (shape, extra = "") => svg(`${shape}${extra}`);
  if (["sofa", "sofa-left", "sofa-right"].includes(type)) {
    const left = type === "sofa-left", right = type === "sofa-right";
    const outline = left ? "M1 1H99V60H48V99H1Z" : right ? "M1 1H99V99H52V60H1Z" : "M1 1H99V99H1Z";
    return footprint(`<path d="${outline}" fill="${light}" stroke="${olive}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M3 4H97V24H17V${left || !right ? 98 : 58}H3ZM83 24H97V${right || !left ? 98 : 58}H83Z" fill="${dark}"/>
      <path d="M50 25V${left || right ? 58 : 98}" stroke="${seam}" stroke-width="1.5"/>`);
  }
  if (type === "armchair") return footprint(`<rect x="8" y="6" width="84" height="88" rx="17" fill="${light}" stroke="${olive}" stroke-width="4"/><path d="M13 11H87V31H13ZM13 11H29V88H13ZM71 11H87V88H71Z" fill="${dark}"/>`);
  if (type === "chair") return footprint(`<rect x="13" y="8" width="74" height="84" rx="16" fill="${light}" stroke="${olive}" stroke-width="4"/><path d="M17 12H83V35H17Z" rx="12" fill="${dark}"/>`);
  if (type === "ottoman") return footprint(`<rect x="9" y="7" width="82" height="86" rx="22" fill="${light}" stroke="${olive}" stroke-width="4"/><path d="M50 10V90M12 51H88" stroke="${seam}" stroke-width="2"/>`);
  if (type === "dining-table") return footprint(`<rect x="18" y="22" width="64" height="56" rx="23" fill="${light}" stroke="${olive}" stroke-width="4"/><g fill="${dark}"><rect x="26" y="5" width="16" height="12" rx="4"/><rect x="58" y="5" width="16" height="12" rx="4"/><rect x="26" y="83" width="16" height="12" rx="4"/><rect x="58" y="83" width="16" height="12" rx="4"/></g>`);
  if (type === "coffee-table" || type === "table") return footprint(`<circle cx="50" cy="50" r="40" fill="${light}" stroke="${olive}" stroke-width="4"/><circle cx="50" cy="50" r="11" fill="${dark}"/>`);
  if (type === "rug") return footprint(`<rect x="7" y="12" width="86" height="76" rx="7" fill="${soft}" stroke="#a89c86" stroke-width="3" stroke-dasharray="6 4"/><path d="M12 34H88M12 55H88M12 76H88" stroke="#d3cab9" stroke-width="2"/>`);
  if (type === "bed") return footprint(`<rect x="16" y="5" width="68" height="90" rx="7" fill="${light}" stroke="${olive}" stroke-width="4"/><rect x="22" y="12" width="24" height="22" rx="7" fill="${dark}"/><rect x="54" y="12" width="24" height="22" rx="7" fill="${dark}"/><path d="M19 41H81" stroke="${seam}" stroke-width="2"/>`);
  if (type === "cabinet") return footprint(`<rect x="5" y="27" width="90" height="46" rx="4" fill="${light}" stroke="${olive}" stroke-width="4"/><path d="M35 29V71M65 29V71" stroke="${seam}" stroke-width="2"/>`);
  if (type === "plant") return footprint(`<circle cx="50" cy="50" r="40" fill="${light}" stroke="${olive}" stroke-width="4"/><path d="M50 50C28 47 27 28 36 21C48 27 53 38 50 50ZM50 50C53 28 72 27 79 36C73 48 62 53 50 50ZM50 50C72 53 73 72 64 79C52 73 47 62 50 50ZM50 50C47 72 28 73 21 64C27 52 38 47 50 50Z" fill="${dark}"/>`);
  return footprint(`<rect x="8" y="8" width="84" height="84" rx="12" fill="${light}" stroke="${olive}" stroke-width="4"/>`);
}


export function mountRoomLayout(panel, { reference, referenceKey, draft, onSave, onResult,
  onEdit, onOpen, orderUrl, imageData, preparePhoto, requestRender, toast, t }) {
  const $ = selector => panel.querySelector(selector);
  const $$ = selector => [...panel.querySelectorAll(selector)];
  const board = $("#planBoard");
  const layer = $("#planItemsLayer");
  const catalog = $("#planCatalog");
  const instruction = $("#planInstruction");
  const generate = $("#generateInterior");
  const plan = {
    room: { width: 6000, depth: 4500 }, items: [], zoom: 1, floor: null, wall: null, camera: null, ...draft,
    selectedId: null, editingId: null, undo: [], clipboard: null, pasteIndex: 0, snapGuides: [],
  };
  const clamp = (min, value, max) => Math.min(max, Math.max(min, value));
  const handles = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  const selectedItem = () => plan.items.find(item => item.id === plan.selectedId) || null;
  const itemWidthPercent = item => item.width / plan.room.width * 100;
  const itemDepthPercent = item => item.depth / plan.room.depth * 100;
  let busy = false, pending, pendingUploads = 0, activePointer;
  let catalogRequest, catalogTarget, previewBlob, previewUrl;

  instruction.value = draft?.brief || "";
  function save(requirePersistence = false) {
    const { room, items, zoom, floor, wall, camera, lastCatalogPick } = plan;
    return onSave(structuredClone({ room, items, zoom, floor, wall, camera, lastCatalogPick, brief: instruction.value }), requirePersistence === true);
  }
  instruction.addEventListener("change", save);
  const snapshot = () => ({ items: structuredClone(plan.items), room: { ...plan.room }, camera: plan.camera ? { ...plan.camera } : null });
  function pushUndo() {
    plan.undo.push(snapshot());
    if (plan.undo.length > 30) plan.undo.shift();
  }
  function restoreUndo() {
    const previous = plan.undo.pop();
    if (!previous) return toast("Nothing to undo");
    plan.items = previous.items; plan.room = previous.room; plan.camera = previous.camera;
    plan.selectedId = null; plan.editingId = null; plan.snapGuides = [];
    hideContextMenu(); closeCatalog(); renderPlan();
  }

  function itemBoundsPercent(item) {
    const radians = (Number(item.rotation) || 0) * Math.PI / 180;
    const width = itemWidthPercent(item), depth = itemDepthPercent(item);
    const centerXMm = item.x / 100 * plan.room.width + item.width / 2;
    const centerYMm = item.y / 100 * plan.room.depth + item.depth / 2;
    const rotatedWidthMm = Math.abs(item.width * Math.cos(radians)) + Math.abs(item.depth * Math.sin(radians));
    const rotatedDepthMm = Math.abs(item.width * Math.sin(radians)) + Math.abs(item.depth * Math.cos(radians));
    const centerX = centerXMm / plan.room.width * 100;
    const centerY = centerYMm / plan.room.depth * 100;
    const boundsWidth = rotatedWidthMm / plan.room.width * 100;
    const boundsDepth = rotatedDepthMm / plan.room.depth * 100;
    return { width, depth, centerX, centerY, boundsWidth, boundsDepth, left: centerX - boundsWidth / 2, right: centerX + boundsWidth / 2, top: centerY - boundsDepth / 2, bottom: centerY + boundsDepth / 2 };
  }

  function keepInside(item) {
    const bounds = itemBoundsPercent(item);
    if (bounds.left < 0) item.x -= bounds.left;
    if (bounds.right > 100) item.x -= bounds.right - 100;
    if (bounds.top < 0) item.y -= bounds.top;
    if (bounds.bottom > 100) item.y -= bounds.bottom - 100;
  }

  function updateDistanceGuides() {
    const container = $("#distanceGuides");
    const item = selectedItem();
    if (!item) { container.innerHTML = ""; return; }
    const bounds = itemBoundsPercent(item);
    const left = Math.max(0, Math.round(bounds.left / 100 * plan.room.width));
    const top = Math.max(0, Math.round(bounds.top / 100 * plan.room.depth));
    const right = Math.max(0, Math.round((100 - bounds.right) / 100 * plan.room.width));
    const bottom = Math.max(0, Math.round((100 - bounds.bottom) / 100 * plan.room.depth));
    const nearest = plan.items.filter(current => current.id !== item.id).map(current => {
      const other = itemBoundsPercent(current);
      const ax1 = bounds.left / 100 * plan.room.width, ay1 = bounds.top / 100 * plan.room.depth, ax2 = bounds.right / 100 * plan.room.width, ay2 = bounds.bottom / 100 * plan.room.depth;
      const bx1 = other.left / 100 * plan.room.width, by1 = other.top / 100 * plan.room.depth, bx2 = other.right / 100 * plan.room.width, by2 = other.bottom / 100 * plan.room.depth;
      const dx = Math.max(0, Math.max(ax1 - bx2, bx1 - ax2));
      const dy = Math.max(0, Math.max(ay1 - by2, by1 - ay2));
      return { item: current, bounds: other, distance: Math.round(Math.hypot(dx, dy)), dx, dy };
    }).sort((a, b) => a.distance - b.distance)[0];
    let nearestLine = "";
    if (nearest && nearest.distance > 0) {
      const other = nearest.bounds;
      if (nearest.dx >= nearest.dy && nearest.dx > 0) {
        const start = bounds.right <= other.left ? bounds.right : other.right;
        const end = bounds.right <= other.left ? other.left : bounds.left;
        const overlapTop = Math.max(bounds.top, other.top), overlapBottom = Math.min(bounds.bottom, other.bottom);
        const y = overlapTop <= overlapBottom ? (overlapTop + overlapBottom) / 2 : (bounds.centerY + other.centerY) / 2;
        nearestLine = `<i class="distance-line furniture horizontal" style="left:${Math.min(start, end)}%;top:${y}%;width:${Math.abs(end - start)}%"></i>`;
      } else if (nearest.dy > 0) {
        const start = bounds.bottom <= other.top ? bounds.bottom : other.bottom;
        const end = bounds.bottom <= other.top ? other.top : bounds.top;
        const overlapLeft = Math.max(bounds.left, other.left), overlapRight = Math.min(bounds.right, other.right);
        const x = overlapLeft <= overlapRight ? (overlapLeft + overlapRight) / 2 : (bounds.centerX + other.centerX) / 2;
        nearestLine = `<i class="distance-line furniture vertical" style="left:${x}%;top:${Math.min(start, end)}%;height:${Math.abs(end - start)}%"></i>`;
      }
    }
    container.innerHTML = `<i class="distance-line wall horizontal" style="left:0;top:${bounds.centerY}%;width:${Math.max(0,bounds.left)}%"></i><i class="distance-line wall horizontal" style="left:${bounds.right}%;top:${bounds.centerY}%;width:${Math.max(0,100-bounds.right)}%"></i><i class="distance-line wall vertical" style="left:${bounds.centerX}%;top:0;height:${Math.max(0,bounds.top)}%"></i><i class="distance-line wall vertical" style="left:${bounds.centerX}%;top:${bounds.bottom}%;height:${Math.max(0,100-bounds.bottom)}%"></i>${nearestLine}<span class="distance-left" style="left:${bounds.left / 2}%;top:${bounds.centerY}%">${left} ${t("mm")}</span><span class="distance-right" style="left:${bounds.right + (100 - bounds.right) / 2}%;top:${bounds.centerY}%">${right} ${t("mm")}</span><span class="distance-top" style="left:${bounds.centerX}%;top:${bounds.top / 2}%">${top} ${t("mm")}</span><span class="distance-bottom" style="left:${bounds.centerX}%;top:${bounds.bottom + (100 - bounds.bottom) / 2}%">${bottom} ${t("mm")}</span>${nearest ? `<span class="distance-nearest" style="left:${bounds.centerX}%;top:${bounds.centerY}%">${escape(t(nearest.item.name))} · ${nearest.distance} ${t("mm")}</span>` : ""}`;
  }

  function renderSnapGuides() {
    $("#planSnapGuides").innerHTML = plan.snapGuides.map(guide => { const position = clamp(.35, guide.position, 99.65); return `<span class="plan-snap-guide ${guide.axis === "x" ? "vertical" : "horizontal"}" style="${guide.axis === "x" ? `left:${position}%` : `top:${position}%`}"><b>${escape(t(guide.label))}</b></span>`; }).join("");
  }

  function snapDraggedItem(item) {
    const tolerance = 1.8;
    const bounds = itemBoundsPercent(item);
    const xAnchors = [{ value: 0, type: "wall" }, { value: 100, type: "wall" }];
    const yAnchors = [{ value: 0, type: "wall" }, { value: 100, type: "wall" }];
    plan.items.filter(other => other.id !== item.id).forEach(other => {
      const otherBounds = itemBoundsPercent(other);
      xAnchors.push({ value: otherBounds.left, type: "item", name: other.name }, { value: otherBounds.centerX, type: "item", name: other.name }, { value: otherBounds.right, type: "item", name: other.name });
      yAnchors.push({ value: otherBounds.top, type: "item", name: other.name }, { value: otherBounds.centerY, type: "item", name: other.name }, { value: otherBounds.bottom, type: "item", name: other.name });
    });
    const ownX = [{ value: bounds.left }, { value: bounds.centerX }, { value: bounds.right }];
    const ownY = [{ value: bounds.top }, { value: bounds.centerY }, { value: bounds.bottom }];
    const nearest = (own, anchors) => own.flatMap(point => anchors.map(anchor => ({ distance: Math.abs(point.value - anchor.value), anchor: anchor.value, value: point.value, type: anchor.type, name: anchor.name }))).sort((a, b) => a.distance - b.distance)[0];
    const snapX = nearest(ownX, xAnchors), snapY = nearest(ownY, yAnchors);
    plan.snapGuides = [];
    if (snapX?.distance <= tolerance) { item.x += snapX.anchor - snapX.value; plan.snapGuides.push({ axis: "x", position: snapX.anchor, label: snapX.type === "wall" ? "Wall alignment" : t("Align with {product}").replace("{product}", t(snapX.name)) }); }
    if (snapY?.distance <= tolerance) { item.y += snapY.anchor - snapY.value; plan.snapGuides.push({ axis: "y", position: snapY.anchor, label: snapY.type === "wall" ? "Wall alignment" : t("Align with {product}").replace("{product}", t(snapY.name)) }); }
  }

  async function planImage(plan = snapshot()) {
    const canvas = document.createElement("canvas"), padding = 80;
    const scale = 1280 / Math.max(plan.room.width, plan.room.depth);
    canvas.width = Math.round(plan.room.width * scale + padding * 2);
    canvas.height = Math.round(plan.room.depth * scale + padding * 2);
    const context = canvas.getContext("2d"), width = canvas.width - padding * 2, height = canvas.height - padding * 2;
    context.fillStyle = "#fbfaf6"; context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "#e5e8df"; context.lineWidth = 1;
    for (let x = padding; x <= padding + width; x += width / 20) { context.beginPath(); context.moveTo(x, padding); context.lineTo(x, padding + height); context.stroke(); }
    for (let y = padding; y <= padding + height; y += height / 15) { context.beginPath(); context.moveTo(padding, y); context.lineTo(padding + width, y); context.stroke(); }
    context.strokeStyle = "#293129"; context.lineWidth = 8; context.strokeRect(padding, padding, width, height);
    context.fillStyle = "#293129"; context.font = "600 22px Arial"; context.fillText(`${plan.room.width} mm`, padding + width / 2 - 55, 40); context.save(); context.translate(32, padding + height / 2 + 55); context.rotate(-Math.PI / 2); context.fillText(`${plan.room.depth} mm`, 0, 0); context.restore();
    const loadPlanSymbol = item => new Promise((resolve, reject) => {
      const image = new Image();
      const source = planSymbolMarkup(item.shape).replace("<svg ", '<svg width="100" height="100" ');
      const url = URL.createObjectURL(new Blob([source], { type: "image/svg+xml;charset=utf-8" }));
      image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`Unable to draw ${item.name} on the floor plan.`)); };
      image.src = url;
    });
    for (const item of [...plan.items].sort((a, b) => Number(b.shape === "rug") - Number(a.shape === "rug"))) {
      const x = padding + item.x / 100 * width, y = padding + item.y / 100 * height, itemWidth = item.width / plan.room.width * width, itemDepth = item.depth / plan.room.depth * height;
      const symbol = await loadPlanSymbol(item);
      context.save();
      context.translate(x + itemWidth / 2, y + itemDepth / 2);
      context.rotate(item.rotation * Math.PI / 180);
      context.drawImage(symbol, -itemWidth / 2, -itemDepth / 2, itemWidth, itemDepth);
      context.restore();
    }
    if (plan.camera) { const x = padding + plan.camera.x / 100 * width, y = padding + plan.camera.y / 100 * height; context.fillStyle = "#8a5d32"; context.beginPath(); context.arc(x, y, 14, 0, Math.PI * 2); context.fill(); }
    return canvas.toDataURL("image/png");
  }

  function shape(product) {
    const name = `${product.name} ${product.description || ""}`.toLowerCase();
    if (/кресло|armchair|poltrona/.test(name)) return "armchair";
    if (/столик|coffee table/.test(name)) return "coffee-table";
    if (/стол|table/.test(name)) return "dining-table";
    if (/ков[её]р|rug|carpet/.test(name)) return "rug";
    if (/пуф|ottoman|pouf/.test(name)) return "ottoman";
    if (/стул|chair|sedia/.test(name)) return "chair";
    if (/диван|sofa|sectional|chaise|divano/.test(name)) {
      if (/углов|chaise|corner|sectional|оттоманк/.test(name)) {
        if (/прав|right|destr/.test(name)) return "sofa-right";
        if (/лев|left|sinistr/.test(name)) return "sofa-left";
      }
      return "sofa";
    }
    return "furniture";
  }

  function fits(item, room = plan.room) {
    const angle = item.rotation * Math.PI / 180;
    const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
    return item.width * c + item.depth * s <= room.width + .001 &&
      item.width * s + item.depth * c <= room.depth + .001;
  }

  function renderPlan() {
    board.style.aspectRatio = `${plan.room.width} / ${plan.room.depth}`;
    board.style.setProperty("--zoom", plan.zoom);
    $("#roomWidth").value = plan.room.width;
    $("#roomDepth").value = plan.room.depth;
    const area = (plan.room.width * plan.room.depth / 1e6).toLocaleString(document.documentElement.lang, {minimumFractionDigits: 1, maximumFractionDigits: 1});
    $("#roomArea").textContent = `${area} ${t("m²")}`;
    $("#planWidth").textContent = `${plan.room.width} ${t("mm")}`;
    $("#planDepth").textContent = `${plan.room.depth} ${t("mm")}`;
    $("#zoomValue").textContent = `${Math.round(plan.zoom * 100)}%`;
    $("#itemCount").textContent = `${t("Items")}: ${plan.items.length}`;
    $("#planEmpty").hidden = !!plan.items.length;
    generate.disabled = busy || pendingUploads > 0 || !plan.items.length;
    generate.setAttribute("aria-busy", String(busy));
    const focused = document.activeElement?.dataset.planId;
    layer.innerHTML = plan.items.map(item => {
      const selected = item.id === plan.selectedId;
      const editing = item.id === plan.editingId;
      const name = escape(t(item.name));
      const dimensions = `${item.width} × ${item.depth} ${t("mm")}`;
      const controls = !editing ? "" : `<button class="plan-rotate-handle" data-rotate type="button" aria-label="${t("Rotate item")}">↻</button>${item.reference ? "" : handles.map(handle => `<button class="plan-resize-handle ${handle}" data-resize="${handle}" type="button" aria-label="${t("Resize item")} ${handle}"></button>`).join("")}`;
      return `<div class="plan-item ${item.kind}${selected ? " selected" : ""}${editing ? " editing" : ""}"
        data-plan-id="${item.id}" role="button" tabindex="0" aria-label="${name}" aria-pressed="${selected}"
        style="left:${item.x}%;top:${item.y}%;width:${itemWidthPercent(item)}%;height:${itemDepthPercent(item)}%;transform:rotate(${item.rotation}deg)">
        <i class="plan-object-symbol">${planSymbolMarkup(item.shape)}</i>${selected ? `<small>${dimensions}</small>` : ""}${controls}</div>`;
    }).join("");
    if (focused) [...layer.children].find(node => node.dataset.planId === focused)?.focus({preventScroll:true});
    const item = selectedItem(), preview = $("#selectedItemImage"), icon = $("#selectedItemShape");
    $("#selectedItem").hidden = !item;
    $("#planSelectNote").hidden = !!item;
    if (item) {
      $("#selectedItemName").textContent = t(item.name);
      $("#selectedItemSize").textContent = `${item.width} × ${item.depth} ${t("mm")}`;
      const blob = item.reference?.image;
      if (previewBlob !== blob) {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        previewBlob = blob;
        previewUrl = blob ? URL.createObjectURL(blob) : "";
        if (previewUrl) preview.src = previewUrl;
        else preview.removeAttribute("src");
      }
      preview.hidden = !blob;
      icon.hidden = !!blob;
      icon.className = "selected-plan-symbol";
      icon.innerHTML = planSymbolMarkup(item.shape);
    }
    const camera = $("#planCamera");
    camera.hidden = !plan.camera;
    if (plan.camera) Object.assign(camera.style, {
      left: `${plan.camera.x}%`, top: `${plan.camera.y}%`, transform: `translate(-50%, -50%) rotate(${plan.camera.rotation}deg)`,
    });
    updateDistanceGuides();
    renderSnapGuides();
  }

  function putItem(product, key, target, persist = true) {
    if (!target && plan.items.length >= 40) { toast("The plan can contain up to 40 items."); return false; }
    if (product && ![product.size?.width, product.size?.depth].every(value => Number.isFinite(value) && value > 0)) {
      toast("This product has no confirmed width and depth.");
      return false;
    }
    const data = product ? { shape: shape(product), name: product.name, width: product.size.width, depth: product.size.depth,
      kind: "catalog-item", reference: { key, description: product.description, image: product.image, height: product.size.height ?? null } }
      : { ...templates[key], shape: key };
    const item = {
      id: crypto.randomUUID(), rotation: 0, x: 8 + plan.items.length % 2 * 43,
      y: Math.min(70, 12 + Math.floor(plan.items.length / 2) * 24), ...target, ...data,
    };
    if (!fits(item)) { toast("This item does not fit in the room."); return false; }
    pushUndo();
    keepInside(item);
    if (target) plan.items = plan.items.map(other => other.id === target.id ? item : other);
    else plan.items.push(item);
    plan.selectedId = item.id;
    plan.editingId = null;
    renderPlan();
    if (persist) void save();
    return true;
  }

  for (const button of $$("[data-plan-add]")) {
    const type = button.dataset.planAdd;
    const icon = button.querySelector("i");
    icon.className = "plan-symbol-slot";
    icon.innerHTML = planSymbolMarkup(type === "arc" ? shape(reference) : type);
    button.addEventListener("click", () => type === "arc" ? putItem(reference, referenceKey) : putItem(null, type));
  }

  function pointerPosition(event) {
    const box = board.getBoundingClientRect();
    return { x: clamp(0, (event.clientX - box.left) / box.width, 1), y: clamp(0, (event.clientY - box.top) / box.height, 1), box };
  }
  function hideContextMenu() { $("#planContextMenu").hidden = true; }
  function closeCatalog() { catalogRequest?.abort(); if (catalog.open) catalog.close(); }
  function openCatalog(target) {
    hideContextMenu();
    catalogTarget = target?.id;
    $("#planSearchResults").replaceChildren();
    $("#planVariants").hidden = true;
    $("#planSearchStatus").textContent = "";
    $("#planQuery").value = "";
    catalog.showModal();
    $("#planQuery").focus();
  }
  $("#planFind").onclick = () => openCatalog();
  $("#planSwap").onclick = $("#openPlanCatalog").onclick = () => openCatalog(selectedItem());
  $("#closePlanCatalog").onclick = closeCatalog;
  catalog.addEventListener("close", () => catalogRequest?.abort());
  const targetItem = () => plan.items.find(item => item.id === catalogTarget);
  $("#planBrowseCatalog").onclick = async () => {
    const button = $("#planBrowseCatalog");
    button.disabled = true;
    try {
      await save(true);
      if (catalog.open) location.assign(startLayoutPicker(catalogTarget));
    } catch {
      toast("This browser could not save the room. Keep this tab open.");
    } finally {
      button.disabled = false;
    }
  };

  async function addFromCatalog(pick, id) {
    if (draft?.lastCatalogPick === id) return;
    const target = plan.items.find(item => item.id === pick.targetId);
    if (pick.targetId && !target) {
      toast("The selected item is no longer on the plan.");
      return;
    }
    if (putItem(pick.product, pick.productPage, target, false)) {
      plan.lastCatalogPick = id;
      await save(true);
      board.scrollIntoView({ block: "center" });
    }
  }

  function catalogSignal() {
    catalogRequest?.abort();
    catalogRequest = new AbortController();
    return catalogRequest.signal;
  }
  $("#planSearch").addEventListener("submit", async event => {
    event.preventDefault();
    const query = $("#planQuery").value.trim();
    if (!query) return;
    const signal = catalogSignal(), status = $("#planSearchStatus"), results = $("#planSearchResults");
    status.textContent = t("Searching the catalog…");
    $("#planVariants").hidden = true;
    results.replaceChildren();
    try {
      const response = await fetch(`/api/catalog?${new URLSearchParams({scope:"furniture", q:query, limit:"24", searchBy:"product"})}`, {signal});
      if (!response.ok) throw new Error();
      const { products } = await response.json();
      if (signal.aborted) return;
      const matching = products.filter(product => product.sourceId && product.image);
      status.textContent = matching.length ? "" : t("No products found.");
      for (const product of matching) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = [product.name, product.article, product.brand].filter(Boolean).join(" · ");
        button.onclick = () => void loadVariants(product, query);
        results.append(button);
      }
    } catch {
      if (!signal.aborted) status.textContent = t("The catalog is unavailable.");
    }
  });

  async function loadVariants(product, article) {
    const signal = catalogSignal(), status = $("#planSearchStatus"), variants = $("#planVariants");
    variants.hidden = true;
    status.textContent = t("Loading configurations…");
    try {
      const query = new URLSearchParams({source:product.source, product:product.sourceId, options:"1", article});
      const response = await fetch(`/api/catalog/room-reference?${query}`, {signal});
      if (!response.ok) throw new Error();
      const { options } = await response.json();
      if (signal.aborted) return;
      $("#planVariant").replaceChildren(...options.map(option => new Option(option.label || product.name, option.href)));
      variants.hidden = !options.length;
      status.textContent = options.length ? "" : t("No products found.");
      if (options.length) $("#planVariant").focus();
    } catch {
      if (!signal.aborted) status.textContent = t("The configuration is unavailable.");
    }
  }
  $("#planApply").onclick = async () => {
    const href = $("#planVariant").value;
    if (!href) return;
    const signal = catalogSignal(), status = $("#planSearchStatus");
    const url = new URL(href, location.origin);
    const [, , , source, product] = url.pathname.split("/");
    const query = new URLSearchParams(url.search);
    query.set("source", source);
    query.set("product", decodeURIComponent(product));
    status.textContent = t("Loading configurations…");
    try {
      const { product: selection, productPage } = await loadCatalogReference(query, {signal});
      if (signal.aborted) return;
      if (putItem(selection, productPage, targetItem())) closeCatalog();
      else status.textContent = "";
    } catch {
      if (!signal.aborted) status.textContent = t("The configuration is unavailable.");
    }
  };

  layer.addEventListener("contextmenu", event => {
    const node = event.target.closest("[data-plan-id]");
    if (!node) return;
    event.preventDefault();
    plan.selectedId = node.dataset.planId;
    plan.editingId = null;
    const { x, y } = pointerPosition(event), menu = $("#planContextMenu");
    menu.style.left = `${clamp(2, x * 100, 57)}%`;
    menu.style.top = `${clamp(2, y * 100, 78)}%`;
    menu.hidden = false;
    renderPlan();
  });

  function begin(event, gesture) {
    event.preventDefault();
    event.stopPropagation();
    hideContextMenu();
    board.focus({preventScroll:true});
    const box = board.getBoundingClientRect();
    activePointer = { id:event.pointerId, x:event.clientX, y:event.clientY, box, ...gesture };
    board.setPointerCapture(event.pointerId);
  }

  layer.addEventListener("pointerdown", event => {
    if (event.button !== 0 || activePointer) return;
    const node = event.target.closest("[data-plan-id]");
    const item = plan.items.find(candidate => candidate.id === node?.dataset.planId);
    if (!item) return;
    const handle = event.target.closest("[data-resize]")?.dataset.resize;
    const rotate = event.target.closest("[data-rotate]");
    const previous = plan.lastPointer;
    const now = performance.now();
    const double = !handle && !rotate && previous?.id === item.id && now - previous.time < 430 &&
      Math.hypot(event.clientX - previous.x, event.clientY - previous.y) < 22;
    if (item.id !== plan.selectedId) plan.editingId = null;
    plan.selectedId = item.id;
    if (double) {
      event.stopPropagation();
      plan.lastPointer = null;
      plan.editingId = item.id;
    } else {
      plan.lastPointer = handle || rotate ? null : {id:item.id, time:now, x:event.clientX, y:event.clientY};
      const rect = node.getBoundingClientRect();
      begin(event, {type:rotate ? "rotate" : handle ? "resize" : "move", handle, source:{...item},
        center:{x:rect.x + rect.width / 2, y:rect.y + rect.height / 2}});
    }
    renderPlan();
  });

  function placeCamera(event) {
    const { x, y } = pointerPosition(event);
    plan.camera = {x:x*100, y:y*100, height:1500, rotation:Math.atan2(.5-y,.5-x)*180/Math.PI};
  }
  board.addEventListener("dblclick", event => {
    if (event.target.closest("[data-plan-id],button")) return;
    pushUndo(); placeCamera(event); renderPlan(); void save();
  });
  board.addEventListener("pointerdown", event => {
    if (event.button !== 0 || event.target.closest("[data-plan-id],button")) return;
    hideContextMenu();
    plan.selectedId = plan.editingId = null;
    renderPlan();
  });
  for (const [selector, type, axis] of [
    ["#resizeRoomWidth","room","width"], ["#resizeRoomDepth","room","depth"], ["#planCamera","camera",null],
  ]) {
    $(selector).addEventListener("pointerdown", event => {
      if (event.button === 0 && !activePointer) begin(event, {type, axis, room:{...plan.room}});
    });
  }

  function setRoom(next, retainMillimeters) {
    if (!plan.items.every(item => fits(item, next))) return false;
    if (retainMillimeters) {
      for (const item of plan.items) {
        item.x *= plan.room.width / next.width;
        item.y *= plan.room.depth / next.depth;
      }
    }
    plan.room = next;
    plan.items.forEach(keepInside);
    return true;
  }

  function resizeItem(item, handle, dx, dy) {
    const angle = item.rotation * Math.PI / 180;
    const c = Math.cos(angle), s = Math.sin(angle);
    const horizontal = handle.includes("w") ? -1 : Number(handle.includes("e"));
    const vertical = handle.includes("n") ? -1 : Number(handle.includes("s"));
    const width = Math.max(200, Math.round((item.width + horizontal * (dx*c + dy*s))/10)*10);
    const depth = Math.max(200, Math.round((item.depth + vertical * (-dx*s + dy*c))/10)*10);
    const shiftX = horizontal * (width-item.width)/2, shiftY = vertical * (depth-item.depth)/2;
    return {...item, width, depth,
      x:item.x+(shiftX*c-shiftY*s+(item.width-width)/2)/plan.room.width*100,
      y:item.y+(shiftX*s+shiftY*c+(item.depth-depth)/2)/plan.room.depth*100};
  }

  board.addEventListener("pointermove", event => {
    const gesture = activePointer;
    if (!gesture || gesture.id !== event.pointerId) return;
    const mx = event.clientX - gesture.x, my = event.clientY - gesture.y;
    if (!gesture.changed) {
      if (Math.hypot(mx,my) < 3) return;
      pushUndo();
      plan.lastPointer = null;
      gesture.changed = true;
    }
    const dx = mx / gesture.box.width, dy = my / gesture.box.height;
    if (gesture.type === "room") {
      const { room, axis } = gesture;
      const width = axis === "width";
      const value = Math.round(room[axis]*(1+(width ? dx : dy))/50)*50;
      setRoom({...room,[axis]:width ? clamp(2500,value,14000) : clamp(2200,value,11000)},false);
    } else if (gesture.type === "camera") placeCamera(event);
    else {
      const item = selectedItem(), {source} = gesture;
      if (!item || item.id !== source.id) return;
      if (gesture.type === "rotate") {
        const angle = (x,y) => Math.atan2(y-gesture.center.y,x-gesture.center.x)*180/Math.PI;
        const raw = source.rotation + angle(event.clientX,event.clientY) - angle(gesture.x,gesture.y);
        const quarter = Math.round(raw/90)*90;
        const rotation = ((Math.round(Math.abs(raw-quarter)<=7 ? quarter : raw)%360)+360)%360;
        if (fits({...item,rotation})) item.rotation = rotation;
      } else if (gesture.type === "resize") {
        const next = resizeItem(source,gesture.handle,dx*plan.room.width,dy*plan.room.depth);
        if (fits(next)) Object.assign(item,next);
      } else {
        item.x = source.x + dx*100; item.y = source.y + dy*100;
        snapDraggedItem(item);
      }
      keepInside(item);
    }
    renderPlan();
  });
  board.addEventListener("lostpointercapture", event => {
    if (event.pointerId !== activePointer?.id) return;
    const { changed } = activePointer;
    activePointer = null;
    plan.snapGuides = [];
    renderPlan();
    if (changed) void save();
  });

  function resizeRoom() {
    const width = Math.round(clamp(2500,Number($("#roomWidth").value)||plan.room.width,14000));
    const depth = Math.round(clamp(2200,Number($("#roomDepth").value)||plan.room.depth,11000));
    if (width !== plan.room.width || depth !== plan.room.depth) {
      pushUndo();
      if (setRoom({width,depth},true)) void save();
      else { plan.undo.pop(); toast("This item does not fit in the room."); }
    }
    renderPlan();
  }
  $("#roomWidth").onchange = $("#roomDepth").onchange = resizeRoom;
  for (const [id, step] of [["#zoomOut",-.1],["#zoomIn",.1]]) {
    $(id).onclick = () => {
      plan.zoom = clamp(.7,Math.round(10*(plan.zoom+step))/10,1.3);
      renderPlan(); void save();
    };
  }

  panel.addEventListener("keydown", event => {
    if (panel.hidden || catalog.open || event.defaultPrevented) return;
    const key = event.key.toLowerCase();
    if (event.target.closest("input,textarea,select,[contenteditable]")) return;
    const item = selectedItem(), command = event.ctrlKey || event.metaKey;
    if (key === "escape") { hideContextMenu(); plan.selectedId = plan.editingId = null; renderPlan(); }
    else if (event.target.dataset.planId && ["enter"," "].includes(key)) {
      event.preventDefault(); plan.selectedId = plan.editingId = event.target.dataset.planId; renderPlan();
    } else if (command && key === "z") { event.preventDefault(); restoreUndo(); void save(); }
    else if (command && key === "v" && plan.clipboard) {
      event.preventDefault();
      if (!fits(plan.clipboard) || plan.items.length >= 40) { toast("This item does not fit in the room."); return; }
      pushUndo();
      const copy = structuredClone(plan.clipboard);
      copy.id = crypto.randomUUID();
      copy.x += 2.5 * ++plan.pasteIndex; copy.y += 2.5 * plan.pasteIndex;
      keepInside(copy);
      plan.items.push(copy); plan.selectedId = copy.id; plan.editingId = null;
      renderPlan(); void save();
    } else if (item && (command && ["c","x"].includes(key) || ["delete","backspace"].includes(key))) {
      event.preventDefault();
      if (command && ["c","x"].includes(key)) {
        plan.clipboard = structuredClone(item); plan.pasteIndex = 0;
        if (key === "c") { toast("Item copied"); return; }
      }
      pushUndo();
      plan.items = plan.items.filter(other => other.id !== item.id);
      plan.selectedId = plan.editingId = null; renderPlan(); void save();
    }
  });

  function updateSurfaces() {
    for (const [key, selector] of [["floor","#floorUploadLabel"],["wall","#wallUploadLabel"]]) {
      const label = $(selector);
      label.textContent = plan[key]?.name || t("Add reference");
      label.closest("label").classList.toggle("has-reference",Boolean(plan[key]));
    }
  }
  for (const [key, selector] of [["floor","#floorUpload"],["wall","#wallUpload"]]) {
    let revision = 0;
    $(selector).onchange = async event => {
      const file = event.target.files[0];
      event.target.value = "";
      if (!file) return;
      const current = ++revision;
      pendingUploads++;
      renderPlan();
      try {
        const image = await preparePhoto(file);
        if (current !== revision) return;
        plan[key] = {image,name:file.name};
        updateSurfaces(); void save();
      } catch (error) {
        if (current === revision) toast(error.message);
      } finally { pendingUploads--; renderPlan(); }
    };
  }

  async function buildPayload(snapshot) {
    const images = [], manifest = [], keys = new Set(), items = [];
    function add(image, role, name) {
      images.push(image);
      manifest.push({imageNumber:images.length+1,role,name});
    }
    if (snapshot.floor) add(snapshot.floor.image,"floor finish",snapshot.floor.name);
    if (snapshot.wall) add(snapshot.wall.image,"wall finish",snapshot.wall.name);
    for (const item of snapshot.items) {
      const {reference} = item;
      if (reference && !keys.has(reference.key) && images.length < 8) {
        add(await preparePhoto(reference.image),`exact reference for ${item.name}`,item.name);
        keys.add(reference.key);
      }
      items.push({
        name:item.name, type:item.shape, width:item.width, depth:item.depth,
        x:item.x, y:item.y, rotation:item.rotation, upholstery:reference?.description,
        referenceName:keys.has(reference?.key) ? item.name : undefined,
      });
    }
    const planRender = {
      room:{width:snapshot.room.width,length:snapshot.room.depth},items,camera:snapshot.camera,
      planImage:await planImage(snapshot),referenceImages:images,referenceManifest:manifest,
    };
    return {operation:"plan_render",outputSize:"1536x1024",prompt:promptForPlan(planRender,snapshot.brief),planRender};
  }

  function status(message, state = "") {
    const node = $("#planRenderStatus");
    node.textContent = t(message);
    node.className = `plan-render-status ${state}`;
  }
  generate.onclick = async () => {
    if (generate.disabled) return;
    const current = structuredClone({...snapshot(),floor:plan.floor,wall:plan.wall,brief:instruction.value.trim()});
    const fingerprint = JSON.stringify(current);
    busy = true; renderPlan();
    $("#planProcessing").classList.add("show");
    status("Preparing the floor plan and furniture references…","active");
    try {
      if (pending?.fingerprint !== fingerprint) {
        pending = {fingerprint,key:crypto.randomUUID(),body:JSON.stringify(await buildPayload(current))};
      }
      const result = await requestRender(pending.body,pending.key);
      if (!result) { status(""); return; }
      const source = await imageData(result);
      const items = current.items.map(item => ({
        name:t(item.name), size:{width:item.width, depth:item.depth, height:item.reference?.height},
        description:item.reference?.description, productKey:item.reference?.key,
      }));
      await onResult({id:crypto.randomUUID(),source,items,mode:"layout",label:"Interior from plan",created:new Date().toISOString()});
      pending = null;
      status("Interior created successfully.","success");
      $("#interiorResult").scrollIntoView({block:"nearest"});
    } catch (error) {
      if (error.permanent) pending = null;
      status(error.message || "Unable to create the interior.","error");
    } finally { busy = false; $("#planProcessing").classList.remove("show"); renderPlan(); }
  };

  function showResult(entry) {
    $("#interiorResult").classList.toggle("show",Boolean(entry));
    if (!entry) return;
    const download = $("#downloadInteriorResult");
    $("#interiorResultImage").src = download.href = entry.source;
    const extension = /^data:image\/(png|jpeg|webp);/.exec(entry.source)?.[1] ?? "webp";
    download.download = `room-design-${entry.id}.${extension}`;
    $("#openInteriorResult").onclick = () => onOpen(entry);
    $("#editInteriorResult").onclick = () => onEdit(entry);
    $("#toOrder").href = orderUrl(entry);
  }
  updateSurfaces(); renderPlan();
  return {renderPlan,updateSurfaces,showResult,addFromCatalog};
}
