// In My Room, adapted from Escapade ea024f9 for Room Design furniture and renders.
import { clearLayoutPicker, startLayoutPicker, takeLayoutProduct } from "./layout-picker.mjs";
import { favoriteHeartPath } from "./favorite-heart.mjs";
import { readFavoriteRenderIds, removeFavoriteRender, saveFavoriteRender, watchRenderFavorites } from "./render-favorites.mjs";
import { mountRoomLayout } from "./room-layout.mjs";
import { mountRoomMaterial, roomMaterialInstruction, roomMaterialReference } from "./room-material.mjs";
import { roomLayoutCopy } from "./room-layout-copy.mjs";
import { catalogProductReturnUrl, loadCatalogReference } from "./catalog.mjs";
import { importRoomProductHistory, readRoomProductHistory, rememberRoomProduct } from "./product-history.mjs";
import { isRoomId, readRoomRecord, writeRoomRecord } from "./project-store.mjs";
import { configuratorReturnUrl, norrConfiguratorOrigin, roomDesignOrigin, roomReadyMessage, roomTransferMessage } from "./handoff.mjs";

import { furnitureLanguages, readFurnitureLanguage, rememberFurnitureLanguage } from "./furniture-locale.mjs";
import { translateFurnitureText } from "./furniture-text.mjs";
import { italianRoomCopy } from "./room-it.mjs";
import { russianRoomCopy } from "./room-ru.mjs";
import { mountFurnitureLanguagePicker } from "./language-picker.mjs";

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
let [roomId, transferId] = location.hash.slice(1).split("/");
const demoRoom = new URL("./assets/room-demo-scene-1.jpg", location.href).href;
const background = $("#roomBackground");
const canvas = $("#roomCanvas");
const pointMenu = $("#placementPoint");
const pointOrbit = $("#placementOrbit");
const pointButtons = $$("[data-point-action]");
const startHint = $("#roomStartHint");
const roomPrompt = $("#roomPrompt");
const generate = $("#generateRoom");
const upscaleButton = $("#upscaleRoom");
const resetButton = $("#resetRoom");
const materialGenerate = $("#confirmRoomMaterial");
const temperature = $("#roomLightTemperature");
const temperatureMatrix = $("#roomTemperatureMatrix");
const lightPreview = $("#roomLightPreview");
const historyList = $("#renderHistoryList");
const defaultLighting = { timeOfDay: "day", cctK: 3500 };
let reference, entrySelection, photoSelection, referenceImageUrl, returnUrl, room, point, action;
let busy = false, uploading = false, version = 0, toastTimer, openingPicker = false;
let upscaleSelected = false;

let language = readFurnitureLanguage();
let lightboxEntry;
let productHistory = [];
let layout, layoutBusy = false;
const dynamicCopy = new Map();
const pendingRenderFavorites = new Set();
let favoriteRenderIds, favoriteReadVersion = 0;
const roomTranslations = { ru: russianRoomCopy, en: {}, it: italianRoomCopy };
function roomCopy(value) {
  const label = roomLayoutCopy[value]?.[language];
  if (label) return label;
  const copy = roomTranslations[language];
  return Object.hasOwn(copy, value) ? copy[value] : translateFurnitureText(value, language);
}
const staticCopy = [];
const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
for (let node = walker.nextNode(); node; node = walker.nextNode()) {
  const original = node.nodeValue;
  const key = original.trim();
  if (Object.hasOwn(russianRoomCopy, key) || Object.hasOwn(italianRoomCopy, key) || Object.hasOwn(roomLayoutCopy, key)) {
    staticCopy.push(() => { node.nodeValue = original.replace(key, roomCopy(key)); });
  }
}
for (const attribute of ["aria-label", "alt", "data-label", "placeholder"]) {
  for (const node of $$(`[${attribute}]`)) {
    const key = node.getAttribute(attribute);
    if (Object.hasOwn(russianRoomCopy, key) || Object.hasOwn(italianRoomCopy, key) || Object.hasOwn(roomLayoutCopy, key)) {
      staticCopy.push(() => node.setAttribute(attribute, roomCopy(key)));
    }
  }
}

function setCopy(selector, value) {
  dynamicCopy.set(selector, value);
  updateCopy(selector, value);
}

function renderLabel(label) {
  const translated = roomCopy(label);
  return translated === label ? label.split(" · ").map(roomCopy).join(" · ") : translated;
}

function updateCopy(selector, value) {
  $(selector).textContent = selector === "#roomPointStatus" ? renderLabel(value) : roomCopy(value);
}

function applyLanguage() {
  document.documentElement.lang = language;
  languagePicker.setLanguage(language);
  staticCopy.forEach(update => update());
  dynamicCopy.forEach((value, selector) => updateCopy(selector, value));
  if (!room) return;
  syncProductCopy();
  materialEditor.translate(room.materialSelection);
  syncMaterialTarget();
  syncLighting();
  for (const option of $("#roomOrderTarget").options) {
    const name = option.value === "existing"
      ? "Existing room furniture (not in this order)"
      : room.items[Number(option.value)]?.name;
    if (name) option.textContent = roomCopy(name);
  }
  if (lightboxEntry) $("#renderLightboxTitle").textContent = renderLabel(lightboxEntry.label);
  renderHistory();
  renderProductHistory();
  layout?.renderPlan();
  layout?.updateSurfaces();
}

function toast(message) {
  const node = $("#toast");
  setCopy("#toast", message);
  node.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove("show"), 3000);
}

function save() {
  return writeRoomRecord(`room:${roomId}`, room).catch(() => toast("This browser could not save the room. Keep this tab open."));
}

function imageData(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Unable to read the image."));
    reader.readAsDataURL(blob);
  });
}

async function preparePhoto(file, { maxSide = 1600, unreadable = "Unable to open the room photo." } = {}) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024) {
    throw new Error("Choose a JPG, PNG or WebP image up to 15 MB.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error(unreadable); });
    const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const frame = document.createElement("canvas");
    frame.width = Math.max(1, Math.round(image.naturalWidth * scale));
    frame.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = frame.getContext("2d");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, frame.width, frame.height);
    context.drawImage(image, 0, 0, frame.width, frame.height);
    return frame.toDataURL("image/jpeg", .92);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function syncPhotoDimensions() {
  if (background.naturalWidth && background.naturalHeight) {
    canvas.style.setProperty("--room-photo-ratio", String(background.naturalWidth / background.naturalHeight));
  }
  updateAvailability();
}

function markedRoomImage(sourceImage, position) {
  const frame = document.createElement("canvas");
  frame.width = sourceImage.naturalWidth;
  frame.height = sourceImage.naturalHeight;
  const context = frame.getContext("2d");
  context.drawImage(sourceImage, 0, 0);
  const x = frame.width * position.x / 100;
  const y = frame.height * position.y / 100;
  const radius = Math.max(6, Math.min(frame.width, frame.height) * .009);
  const line = Math.max(2, radius * .17);
  const crosshairGap = radius * .42;
  context.lineCap = "round";
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.moveTo(x - radius * 1.55, y);
  context.lineTo(x - crosshairGap, y);
  context.moveTo(x + crosshairGap, y);
  context.lineTo(x + radius * 1.55, y);
  context.moveTo(x, y - radius * 1.55);
  context.lineTo(x, y - crosshairGap);
  context.moveTo(x, y + crosshairGap);
  context.lineTo(x, y + radius * 1.55);
  context.strokeStyle = "rgba(255,255,255,.96)";
  context.lineWidth = line * 2.5;
  context.stroke();
  context.strokeStyle = "#4b5e43";
  context.lineWidth = line;
  context.stroke();
  return frame.toDataURL("image/png");
}

function setStatus(message, title, instruction) {
  setCopy("#roomPointStatus", message);
  if (title) setCopy("#roomWorkspaceTitle", title);
  if (instruction) setCopy("#roomCanvasInstruction", instruction);
}

function updateAvailability() {
  if (!room) return;
  const lightingChanged = room.lighting.cctK !== room.appliedLighting.cctK || room.lighting.timeOfDay !== room.appliedLighting.timeOfDay;
  const awaitingMode = Boolean(point && !action && !room.materialSelection);
  generate.toggleAttribute("data-awaiting-mode", awaitingMode);
  pointMenu.toggleAttribute("data-awaiting-mode", awaitingMode);
  const canRender = upscaleSelected || (room.materialSelection ? Boolean(point && action === "material")
    : point ? Boolean(action && reference?.image) : lightingChanged && !room.isDemo);
  const unavailable = busy || layoutBusy || uploading || materialEditor.loading || !background.complete || !background.naturalWidth;
  upscaleButton.disabled = unavailable;
  upscaleButton.setAttribute("aria-pressed", String(upscaleSelected));
  canvas.toggleAttribute("data-upscale-mode", upscaleSelected);
  resetButton.disabled = upscaleSelected || busy;
  materialEditor.setDisabled(busy || layoutBusy || uploading);
  generate.disabled = unavailable || !canRender;
  materialGenerate.disabled = generate.disabled;
}

function syncLightPreview() {
  const selected = room.lighting.cctK;
  const baseline = room.appliedLighting.cctK;
  const active = !upscaleSelected && selected !== baseline;
  if (active) {
    // Inverse temperature gives smaller color shifts at the cool end of the slider.
    const shift = 1000 / selected - 1000 / baseline;
    const red = 1 + shift * .62;
    const green = 1 - Math.abs(shift) * .10;
    const blue = 1 - shift * 1.28;
    temperatureMatrix.setAttribute("values", `${red} 0 0 0 0  0 ${green} 0 0 0  0 0 ${blue} 0 0  0 0 0 1 0`);
  }
  background.style.filter = active ? "url(#roomTemperatureFilter)" : "";
  lightPreview.hidden = !active;
}

function syncLighting() {
  syncLightPreview();
  temperature.value = room.lighting.cctK;
  temperature.setAttribute("aria-valuetext", `${room.lighting.cctK} ${roomCopy("Kelvin")}`);
  $("#roomLightTemperatureValue").value = `${room.lighting.cctK} ${roomCopy("K")}`;
  $$("[data-room-time]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.roomTime === room.lighting.timeOfDay)));
}

function updateLighting(change) {
  room.lighting = { ...room.lighting, ...change };
  syncLighting();
  updateAvailability();
  if (!upscaleSelected && !room.materialSelection && !point) {
    setStatus(room.isDemo ? "Add your product to the demo room before rendering its lighting." :
      generate.disabled ? "Click the image to add or replace a product, or change the lighting." :
        "Lighting updated. Click Create Render to apply it to this room.");
  }
}

function clearPoint() {
  point = action = undefined;
  delete room.photoEdit;
  pointMenu.hidden = pointOrbit.hidden = true;
  startHint.hidden = upscaleSelected || !!room.materialSelection || !room.isDemo;
  $("#roomOrderTargetRow").hidden = true;
  $("#roomResultLabel").classList.remove("show");
  pointButtons.forEach(button => button.classList.remove("active"));
  syncMaterialTarget();
  if (upscaleSelected) {
    setStatus("Click Create Render to enhance the image.", "Enhance image", "2160 × 1440 · PNG");
  } else if (room.materialSelection) setMaterialPointInstruction();
  else setStatus("Click the image, then choose Add or Replace.", "Click the image to place a point", "Set a point, then choose Add or Replace");
  updateAvailability();
}

function setUpscaleMode(selected) {
  upscaleSelected = selected;
  clearPoint();
  syncLightPreview();
  void save();
}

function setMaterialPointInstruction() {
  setStatus("Click the surface you want to change.", "Select the surface to edit", "Affects the selected object or surface");
}

function syncMaterialTarget() {
  const selection = upscaleSelected ? undefined : room.materialSelection;
  const selected = Boolean(selection && action === "material" && point);
  canvas.toggleAttribute("data-material-mode", Boolean(selection));
  const marker = $("#roomMaterialPoint");
  marker.hidden = $("#roomMaterialConfirmation").hidden = !selected;
  $("#roomRenderBar").hidden = selected;
  if (!selected) return;
  marker.style.left = `${point.x}%`;
  marker.style.top = `${point.y}%`;
  marker.style.setProperty("--material-point-color", selection.kind === "color" ? selection.hex : "var(--olive-dark)");
  $("#roomMaterialConfirmationText").textContent = selection.kind === "color"
    ? roomCopy("The selected object or surface will change to {color}.").replace("{color}", selection.hex)
    : roomCopy("The texture will cover the selected object or surface.");
}

function selectMaterial(selection) {
  if (!room || busy || layoutBusy) return;
  const wasUpscaling = upscaleSelected;
  upscaleSelected = false;
  if (selection) room.materialSelection = selection;
  else delete room.materialSelection;
  materialEditor.renderSelection(selection);
  clearPoint();
  if (wasUpscaling) syncLightPreview();
  void save();
}

function placeMaterialPoint(x, y) {
  if (busy || uploading || materialEditor.loading) return;
  point = { x: clamp(x, 0, 100), y: clamp(y, 0, 100) };
  action = "material";
  room.photoEdit = { point, action };
  $("#roomResultLabel").classList.remove("show");
  syncMaterialTarget();
  setStatus("Surface selected", "Surface selected", "Affects the selected object or surface");
  updateAvailability();
  void save();
}

function setPhoto(source, isDemo, items = [], uploadLabel = "Interior render") {
  upscaleSelected = false;
  room.source = source;
  room.items = items;
  room.isDemo = isDemo;
  room.uploadLabel = uploadLabel;
  background.src = source;
  syncLightPreview();
  background.hidden = false;
  $("#roomEmptyState").hidden = true;
  $("#roomWorkspace").hidden = false;
  setCopy("#roomUploadLabel", uploadLabel);
  if (background.complete) syncPhotoDimensions();
  clearPoint();
}

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

function layoutPointActions() {
  if (!point) return;
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;

  const centerX = point.x * width / 100;
  const centerY = point.y * height / 100;
  const shortEdge = Math.min(width, height);
  const diameter = Math.min(54, shortEdge / 3);
  const radius = Math.min(108, shortEdge * .47);
  const inset = diameter / 2 + Math.min(8, diameter / 5);
  const toRadians = degrees => degrees * Math.PI / 180;
  function positions(direction, spread) {
    return [direction - spread, direction + spread].map(degrees => {
      const angle = toRadians(degrees);
      return { x: centerX + radius * Math.cos(angle), y: centerY + radius * Math.sin(angle) };
    });
  }
  const fits = ({ x, y }) => x >= inset && x <= width - inset && y >= inset && y <= height - inset;
  // Keep the actions above the point when they fit, then turn the arc toward the interior of the image.
  const directions = [[-90, 46], [90, 46], [-45, 28], [-135, 28], [45, 28], [135, 28], [0, 38], [180, 38]];
  let pair = directions.map(([direction, spread]) => positions(direction, spread)).find(candidate => candidate.every(fits));
  if (!pair) {
    // Extremely shallow or narrow images may not fit a pair at the preferred radius.
    const halfGap = Math.min(radius * .72, width / 2 - inset);
    const midpoint = clamp(centerX, inset + halfGap, width - inset - halfGap);
    const side = centerY < height / 2 ? 1 : -1;
    const row = clamp(centerY + side * radius * .7, inset, height - inset);
    pair = [{ x: midpoint - halfGap, y: row }, { x: midpoint + halfGap, y: row }];
  }
  pair.sort((a, b) => a.x - b.x || a.y - b.y);
  const markerSize = Math.min(62, diameter * 62 / 54);
  pointMenu.style.setProperty("--marker-size", `${markerSize}px`);
  pointMenu.style.setProperty("--marker-scale", String(markerSize / 62));
  pointMenu.style.setProperty("--action-size", `${diameter}px`);
  pointButtons.forEach((button, index) => {
    button.style.left = `${pair[index].x - centerX - diameter / 2}px`;
    button.style.top = `${pair[index].y - centerY - diameter / 2}px`;
  });

  const [left, right] = pair;
  const midX = (left.x + right.x) / 2;
  const midY = (left.y + right.y) / 2;
  const bendX = clamp(midX + (midX - centerX) * .5, 1, width - 1);
  const bendY = clamp(midY + (midY - centerY) * .5, 1, height - 1);
  pointOrbit.setAttribute("viewBox", `0 0 ${width} ${height}`);
  pointOrbit.firstElementChild.setAttribute("d", `M ${left.x} ${left.y} Q ${bendX} ${bendY} ${right.x} ${right.y}`);
}

function placePoint(x, y) {
  if (busy) return;
  point = { x: clamp(x, 0, 100), y: clamp(y, 0, 100) };
  action = undefined;
  room.photoEdit = { point };
  pointMenu.style.left = `${point.x}%`;
  pointMenu.style.top = `${point.y}%`;
  pointMenu.hidden = pointOrbit.hidden = false;
  layoutPointActions();
  startHint.hidden = true;
  $("#roomOrderTargetRow").hidden = true;
  $("#roomResultLabel").classList.remove("show");
  pointButtons.forEach(button => button.classList.remove("active"));
  setStatus("Point selected. Choose Add or Replace beside it.", "Choose an action beside the point",
    "Add places your product here · Replace swaps the object underneath");
  updateAvailability();
}

function chooseAction(nextAction, previousTarget) {
  if (!point || busy) return;
  action = nextAction;
  const replace = action === "replace";
  const target = $("#roomOrderTarget");
  target.replaceChildren(new Option(roomCopy("Existing room furniture (not in this order)"), "existing"));
  room.items.forEach((item, index) => target.add(new Option(roomCopy(item.name), String(index))));
  if ([...target.options].some(option => option.value === previousTarget)) target.value = previousTarget;
  room.photoEdit = { point, action, target: target.value };
  $("#roomOrderTargetRow").hidden = !replace || !room.items.length;
  pointButtons.forEach(button => button.classList.toggle("active", button.dataset.pointAction === action));
  setStatus(replace ? "Replace selected. The object under the point will be replaced with your product." :
    "Add selected. Your product will be placed at this point.", `${replace ? "Replace" : "Add"} · point selected`,
    replace ? "The item at the point will be replaced with your product" : "Your product will be added at the selected point");
  updateAvailability();
}

function showOverlay(overlay, visible) {
  overlay.hidden = !visible;
  overlay.setAttribute("aria-hidden", String(!visible));
  if (visible) overlay.querySelector(".render-lightbox-bar button, .plan-catalog-head button")?.focus();
}

function orderUrl(entry) {
  return `/in-my-room/order?room=${roomId}&transfer=${transferId}&render=${entry.id}&lang=${language}${entry.mode === "layout" ? "&mode=layout" : ""}`;
}

function renderFileName(entry) {
  const extension = /^data:image\/(png|jpeg|webp);/.exec(entry.source)?.[1] || "webp";
  return `room-design-${entry.id}.${extension}`;
}

function openRender(entry) {
  lightboxEntry = entry;
  $("#renderLightboxTitle").textContent = renderLabel(entry.label);
  $("#renderLightboxImage").src = entry.source;
  const download = $("#renderLightboxDownload");
  download.href = entry.source;
  download.download = renderFileName(entry);
  showOverlay($("#renderLightbox"), true);
}

function editRender(entry) {
  if (busy || uploading || layoutBusy) return;
  changeMode("photo");
  room.lighting = { ...entry.lighting };
  room.appliedLighting = { ...entry.lighting };
  syncLighting();
  setPhoto(entry.source, false, structuredClone(entry.items));
  if (!room.materialSelection) setStatus("Interior render loaded. Set a point and choose Add or Replace.");
  void background.decode().then(() => {
    if (room.source === entry.source && !$("#roomPanel").hidden) {
      syncPhotoDimensions();
      canvas.scrollIntoView({ block: "center" });
    }
  }).catch(() => {});
  void save();
}

function updateRenderHeart(button) {
  const id = button.dataset.favoriteRender;
  const selected = favoriteRenderIds?.has(id) ?? false;
  const label = roomCopy(selected ? "Remove render from favorites" : "Save render to favorites");
  button.disabled = !favoriteRenderIds || pendingRenderFavorites.has(id);
  button.setAttribute("aria-pressed", String(selected));
  button.setAttribute("aria-label", label);
  button.title = label;
  button.firstElementChild.setAttribute("fill", selected ? "currentColor" : "none");
}

async function refreshRenderFavorites() {
  const version = ++favoriteReadVersion;
  try {
    const ids = await readFavoriteRenderIds();
    if (version === favoriteReadVersion) favoriteRenderIds = new Set(ids);
  } catch {
    favoriteRenderIds ??= new Set();
  }
  $$("[data-favorite-render]").forEach(updateRenderHeart);
}

async function toggleRenderFavorite(entry, button) {
  if (button.disabled) return;
  const selected = favoriteRenderIds.has(entry.id);
  pendingRenderFavorites.add(entry.id);
  updateRenderHeart(button);
  try {
    if (selected) await removeFavoriteRender(entry.id);
    else await saveFavoriteRender({ ...entry, label: renderLabel(entry.label) });
    if (selected) favoriteRenderIds.delete(entry.id);
    else favoriteRenderIds.add(entry.id);
  } catch {
    toast("Could not update favorite renders.");
  } finally {
    pendingRenderFavorites.delete(entry.id);
    $$("[data-favorite-render]").forEach(updateRenderHeart);
  }
}

function giovannettiSourceHeaders() {
  try {
    const configurator = new URL(entrySelection?.configurator || "", location.origin);
    if (configurator.origin === location.origin && configurator.pathname === "/catalog/configurator/giovannetti") {
      return { "X-Room-Design-Generation-Source": "giovannetti-in-my-room" };
    }
  } catch { /* Old records can lack a configurator URL. */ }
  return {};
}

function renderHistory() {
  const layouts = room.history.filter(entry => entry.mode === "layout");
  renderHistoryList(historyList, "#renderHistoryCount", "#renderHistoryEmpty", room.history.filter(entry => entry.mode !== "layout"));
  renderHistoryList($("#planHistoryList"), "#planHistoryCount", "#planHistoryEmpty", layouts);
  layout?.showResult(layouts[0]);
}

function renderHistoryList(container, countSelector, emptySelector, entries) {
  const count = entries.length;
  const plural = new Intl.PluralRules(language).select(count);
  const unit = language === "ru" ? { one: "рендер", few: "рендера", many: "рендеров", other: "рендера" }[plural]
    : language === "en" && plural !== "one" ? "renders" : "render";
  $(countSelector).textContent = `${count} ${unit}`;
  $(emptySelector).hidden = count > 0;
  container.replaceChildren(...entries.map(entry => {
    const template = document.createElement("template");
    template.innerHTML = `<article class="render-history-card">
      <button class="render-history-thumb" type="button"><img></button>
      <button class="product-favorite" type="button" data-favorite-render>
        <svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="${favoriteHeartPath}"/></svg>
      </button>
      <div class="render-history-card-foot">
        <time></time>
        <span class="render-history-actions"><button class="edit-render" type="button">${roomCopy("Edit")}</button><a class="download-render" download>${roomCopy("Download")}</a><a class="order-render" target="_blank" rel="noopener">${roomCopy("To Order")}</a></span>
      </div>
    </article>`;
    const card = template.content.firstElementChild;
    const image = card.querySelector("img");
    const thumbnail = card.querySelector(".render-history-thumb");
    const time = card.querySelector("time");
    const download = card.querySelector(".download-render");
    const filename = renderFileName(entry);
    image.src = entry.source;
    const label = renderLabel(entry.label);
    image.alt = label;
    time.dateTime = entry.created;
    time.textContent = new Date(entry.created).toLocaleString(furnitureLanguages[language].locale, { dateStyle: "medium", timeStyle: "short" });
    download.href = entry.source;
    download.download = filename;
    card.querySelector(".order-render").href = orderUrl(entry);
    card.querySelector(".order-render").hidden = entry.items.length === 0;
    thumbnail.setAttribute("aria-label", roomCopy("Open {render} full screen").replace("{render}", label));
    thumbnail.onclick = async () => {
      if (!entry.remoteGeneration) {
        openRender(entry);
        return;
      }
      try {
        const response = await fetch(`/api/account/generations/${encodeURIComponent(entry.id)}`, { cache: "no-store" });
        if (!response.ok) throw new Error("Рендер недоступен.");
        openRender({ ...entry, source: await imageData(await response.blob()) });
      } catch {
        toast("Не удалось открыть сохранённый рендер. Попробуйте ещё раз.");
      }
    };
    const favorite = card.querySelector("[data-favorite-render]");
    favorite.dataset.favoriteRender = entry.id;
    favorite.onclick = () => void toggleRenderFavorite(entry, favorite);
    updateRenderHeart(favorite);
    card.querySelector(".edit-render").onclick = () => editRender(entry);
    return card;
  }));
}

function renderProductHistory() {
  for (const empty of $$("[data-product-history-empty]")) empty.hidden = productHistory.length > 0;
  for (const list of $$("[data-product-history-list]")) {
    list.replaceChildren(...productHistory.map(product => {
      const link = document.createElement("a");
      link.className = "product-history-card";
      link.href = product.href;
      link.target = "_blank";
      link.rel = "noopener";
      const image = document.createElement("img");
      image.src = product.thumbnail;
      image.alt = "";
      image.loading = "lazy";
      const name = document.createElement("strong");
      name.textContent = renderLabel(product.name);
      link.append(image, name);
      return link;
    }));
  }
}

async function refreshProductHistory() {
  productHistory = await readRoomProductHistory(roomId);
  renderProductHistory();
}

async function openRegistration() {
  try {
    await import("/room-design-planner/view?account=1");
    const unhandled = window.dispatchEvent(new Event("room-design:room-registration", { cancelable: true }));
    if (unhandled) throw new Error();
  } catch {
    $("#roomAccount a")?.focus();
    throw new Error("Log in to Room Design to create a render.");
  }
}

function changeMode(mode, updateUrl = true) {
  const showPlan = mode === "layout";
  $("#interiorPanel").hidden = !showPlan;
  $("#roomPanel").hidden = showPlan;
  if (showPlan) layout?.initializePlan();
  for (const [id, active] of [["#roomModePhoto", !showPlan], ["#roomModePlan", showPlan]]) {
    const tab = $(id);
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  }
  if (updateUrl) {
    const url = new URL(location.href);
    if (showPlan) url.searchParams.set("mode", "layout");
    else url.searchParams.delete("mode");
    history.replaceState(history.state, "", url);
  }
}

async function requestLayoutRender(body, key) {
  if (busy || layoutBusy) throw new Error("A render is already in progress.");
  layoutBusy = true;
  updateAvailability();
  try {
    const session = await fetch("/api/auth/me", { cache: "no-store" });
    if (session.status === 401 || (session.ok && !(await session.json()).user)) {
      await openRegistration();
      return null;
    }
    if (!session.ok) throw new Error("Unable to verify your Room Design session.");
    const result = await fetch("/api/generate", {
      method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key, ...giovannettiSourceHeaders() }, body,
    });
    if (result.status === 401) { await openRegistration(); return null; }
    if (!result.ok) {
      const detail = await result.json().catch(() => ({}));
      const creditsExhausted = detail.code === "provider_quota_exhausted";
      const error = new Error(creditsExhausted ? "OpenAI has run out of credits." : detail.error || "Unable to create the interior.");
      error.permanent = creditsExhausted || result.status < 500 && ![408, 425, 429].includes(result.status);
      throw error;
    }
    const image = await result.blob();
    if (!image.size || !image.type.startsWith("image/")) throw new Error("The render service did not return an image.");
    return {
      image,
      remoteId: result.headers.get("X-Room-Design-Persistence") === "giovannetti-s3"
        ? result.headers.get("X-Operation-Id") : null,
    };
  } finally {
    layoutBusy = false;
    updateAvailability();
  }
}

async function renderRoom() {
  updateAvailability();
  if (generate.disabled) return;
  const completedAction = upscaleSelected ? "upscale" : point && action ? action : "lighting";
  const upscale = completedAction === "upscale";
  const position = point && action ? { ...point } : undefined;
  const material = completedAction === "material" ? room.materialSelection : undefined;
  const lighting = { ...(material || upscale ? room.appliedLighting : room.lighting) };
  const items = structuredClone(room.items);
  const brief = roomPrompt.value.trim();
  const currentRoom = room.source;
  const thisVersion = ++version;
  const replace = completedAction === "replace";
  const lightingOnly = completedAction === "lighting";
  const lightInstruction = [
    lighting.timeOfDay === "night"
      ? "Show a true nighttime exterior. Remove daylight and illuminate the room with existing artificial lights."
      : "Show daytime natural light, consistent with the visible windows and the original architecture.",
    `Set artificial lighting to ${lighting.cctK} K. Preserve the geometry, materials, and camera framing.`,
    !replace && brief,
  ].filter(Boolean).join(" ");
  busy = true;
  updateAvailability();
  try {
    const session = await fetch("/api/auth/me", { cache: "no-store" });
    if (session.status === 401 || (session.ok && !(await session.json()).user)) {
      if (thisVersion === version) await openRegistration();
      return;
    }
    if (!session.ok) throw new Error("Unable to verify your Room Design session.");
    if (thisVersion !== version) return;
    $("#roomProcessing").classList.add("show");
    const progress = upscale ? "Enhancing the image…" : material ? material.kind === "color" ? "Changing the selected color…" : "Applying the selected texture…"
      : lightingOnly ? "Updating the room lighting…" : replace ? "Replacing the selected item…" : "Placing your product…";
    setCopy("#roomProcessingTitle", progress);
    setCopy("#roomProcessingDetail", upscale ? "Increasing resolution and detail" : "Matching scale, light and perspective");
    const roomImage = currentRoom.startsWith("data:") ? currentRoom : await imageData(await (await fetch(currentRoom)).blob());
    const ratio = background.naturalWidth / background.naturalHeight;
    const prompt = upscale ? "Upscale the current image without changing its content."
      : material ? roomMaterialInstruction(material, brief) : lightingOnly ? lightInstruction : replace
      ? `Replace the entire existing object selected by the marked point with ${reference.name}.`
      : `Place the configured ${reference.name} at the marked point in the room.`;
    const outputSize = upscale ? "2160x1440" : ratio > 1.12 ? "1536x1024" : ratio < .89 ? "1024x1536" : "1024x1024";
    const payload = { roomImage, prompt, outputSize };
    if (upscale) {
      Object.assign(payload, { operation: "upscale", upscale: true });
    } else if (material) {
      Object.assign(payload, {
        operation: "material",
        material: { scope: "whole-subject", instruction: prompt },
        referenceImage: roomMaterialReference(material),
        pointEdit: { ...position, markedImage: markedRoomImage(background, position) },
      });
    } else if (lightingOnly) {
      Object.assign(payload, { operation: "global_edit", globalEdit: { instruction: lightInstruction } });
    } else {
      const item = { name: reference.name, size: reference.size, description: reference.description };
      const target = $("#roomOrderTarget").value;
      const targetName = replace && target !== "existing" ? items[Number(target)]?.name : undefined;
      if (targetName) items[Number(target)] = item;
      else items.push(item);
      const dimensions = Object.entries(item.size).filter(([, value]) => Number.isFinite(value) && value > 0);
      const hasExactSize = dimensions.length === 3;
      const catalogBrief = !hasExactSize && photoSelection.productPage
        ? [item.description, dimensions.length && `Confirmed dimensions: ${dimensions.map(([axis, value]) => `${axis} ${value} mm`).join(", ")}.`, "Preserve the proportions in the catalogue photo."].filter(Boolean).join(" ")
        : "";
      Object.assign(payload, {
        operation: replace ? "replace" : "place",
        ...(replace ? { replacement: {
          name: targetName || "the existing object at the exact centre of the crosshair",
          scope: "whole-subject",
          ...(brief && { instruction: brief }),
        } } : { placement: position }),
        referenceImage: await imageData(reference.image),
        ...(hasExactSize ? { furnitureReference: {
          name: item.name, description: item.description, widthMm: item.size.width, depthMm: item.size.depth, heightMm: item.size.height,
        } } : {}),
        pointEdit: { ...position, markedImage: markedRoomImage(background, position) },
        additionalInstruction: [lightInstruction, catalogBrief].filter(Boolean).join(" "),
      });
    }
    const response = await fetch("/api/generate", {
      method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID(), ...giovannettiSourceHeaders() },
      body: JSON.stringify(payload),
    });
    if (response.status === 401) {
      if (thisVersion === version) await openRegistration();
      return;
    }
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new Error(error.error || "Unable to create the render.");
    }
    const result = await response.blob();
    if (!result.size || !result.type.startsWith("image/")) throw new Error("The render service did not return an image.");
    const source = await imageData(result);
    if (thisVersion !== version) return;
    const label = upscale ? "Room · image enhanced" : material ? material.kind === "color" ? "Room · color changed" : "Room · texture applied"
      : lightingOnly ? "Room · lighting updated" : `${reference.name} · ${replace ? "replaced in room" : "added to room"}`;
    const remoteId = response.headers.get("X-Room-Design-Persistence") === "giovannetti-s3"
      ? response.headers.get("X-Operation-Id") : null;
    room.history.unshift({ id: remoteId || crypto.randomUUID(), remoteGeneration: Boolean(remoteId), source, label, items, lighting, created: new Date().toISOString() });
    room.appliedLighting = lighting;
    setPhoto(source, false, items);
    const resultLabel = $("#roomResultLabel");
    const resultCopy = upscale ? "AI result · Image enhanced" : material ? material.kind === "color" ? "AI result · Color changed" : "AI result · Texture applied"
      : lightingOnly ? "AI result · Lighting updated" : replace ? "AI result · Product replaced" : "AI result · Product added";
    setCopy("#roomResultLabel", resultCopy);
    resultLabel.classList.add("show");
    setStatus(label, "AI render ready", room.materialSelection ? "Click the surface you want to change." : "Click the image to set another point");
    await save();
    renderHistory();
  } catch (error) {
    if (thisVersion === version) {
      setStatus(error.message);
      toast(error.message);
    }
  } finally {
    if (thisVersion === version) {
      busy = false;
      $("#roomProcessing").classList.remove("show");
      updateAvailability();
    }
  }
}

async function receiveSelection() {
  const selected = await readRoomRecord(`transfer:${transferId}`);
  if (selected) return selected;
  const opener = window.opener;
  if (opener && location.origin === roomDesignOrigin) {
    const transfer = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        window.removeEventListener("message", receive);
        reject(new Error("The furniture preview could not be loaded. Open In My Room from the configurator again."));
      }, 30000);
      function receive(event) {
        if (event.source !== opener || event.origin !== norrConfiguratorOrigin ||
            event.data?.type !== roomTransferMessage || event.data?.id !== transferId) return;
        clearTimeout(timer);
        window.removeEventListener("message", receive);
        resolve(event.data.selection);
      }
      window.addEventListener("message", receive);
      opener.postMessage({ type: roomReadyMessage, id: transferId }, norrConfiguratorOrigin);
    });
    window.opener = null;
    if (transfer?.product?.image instanceof Blob) await writeRoomRecord(`transfer:${transferId}`, transfer);
    return transfer;
  }

  let transfer;
  for (let attempt = 0; attempt < 80 && !transfer; attempt++) {
    transfer = await readRoomRecord(`transfer:${transferId}`);
    if (!transfer) await new Promise(resolve => setTimeout(resolve, 250));
  }
  return transfer;
}

function selectPhotoProduct(selection) {
  photoSelection = selection;
  reference = selection.product;
  if (referenceImageUrl) URL.revokeObjectURL(referenceImageUrl);
  referenceImageUrl = URL.createObjectURL(reference.image);
  $("#roomProductImage").src = $("#roomCatalogImage").src = referenceImageUrl;
  syncProductCopy();
}

function syncProductCopy() {
  returnUrl.searchParams.set("inMyRoom", roomId);
  returnUrl.searchParams.set("lang", language);
  const back = $("#backToConfigurator");
  back.href = returnUrl.href;
  back.textContent = roomCopy(entrySelection.productPage ? "← Product page" : "← Configuration");

  const edit = $("#editConfiguration");
  edit.hidden = !photoSelection.productPage && photoSelection !== entrySelection;
  const editUrl = photoSelection.productPage ? catalogProductReturnUrl(photoSelection.productPage) : new URL(returnUrl);
  editUrl.searchParams.set("inMyRoom", roomId);
  editUrl.searchParams.set("lang", language);
  edit.href = editUrl.href;
  if (photoSelection.productPage) edit.textContent = roomCopy("Open product page");
  else if (!edit.hidden) edit.firstChild.nodeValue = roomCopy("Edit in configurator") + " ";

  const name = reference.name.split(" · ")[0].replace(/^(Диван|Кресло|Стол|Столик|Sofa|Armchair|Table)\s+/i, "");
  const dimensions = [reference.size.width, reference.size.depth, reference.size.height];
  const size = dimensions.some(Boolean) ? dimensions.map(value => value || "—").join(" × ") + " " + roomCopy("mm") : "";
  $$("[data-product-copy]").forEach(node => { node.textContent = roomCopy(node.dataset.productCopy).replace("{product}", name); });
  $$("[data-product-label]").forEach(node => node.setAttribute("aria-label", roomCopy(node.dataset.productLabel).replace("{product}", name)));
  $("#roomTitle").classList.toggle("long-product-name", name.length > 12);
  $("#changeRoomConfiguration strong").textContent = name;
  $("#roomProductSummary").textContent = size;
  $("#roomFabricSummary").textContent = roomCopy(reference.description || reference.name.split(" · ").at(-1));
  $("#roomPrompt").placeholder = roomCopy($("#roomPrompt").dataset.productPlaceholder).replace("{product}", name);
  $("#roomProductImage").alt = name;
  $("#roomCatalogLabel").textContent = roomCopy(reference.name);
  $("#roomCatalogDimensions").textContent = size;
}

async function initialize() {
  const url = new URL(location.href);
  let transfer;
  if (url.searchParams.has("product")) {
    setCopy("#roomLoadingStatus", "Loading your catalog product…");
    transfer = await loadCatalogReference(url.searchParams);
    if (!isRoomId(roomId)) roomId = crypto.randomUUID();
    transferId = crypto.randomUUID();
    await writeRoomRecord(`transfer:${transferId}`, transfer);
    for (const key of ["source", "product", "variant", "finishes", "fabric"]) url.searchParams.delete(key);
    url.hash = `${roomId}/${transferId}`;
    history.replaceState(history.state, "", url);
  } else {
    if (!isRoomId(roomId) || !isRoomId(transferId)) throw new Error("Open In My Room from a furniture configurator.");
    transfer = await receiveSelection();
  }
  if (!transfer?.product) throw new Error(transfer?.error || "The furniture preview could not be loaded. Open In My Room from the configurator again.");
  entrySelection = transfer;
  room = await readRoomRecord(`room:${roomId}`) || {
    source: demoRoom, isDemo: true, items: [], history: [], lighting: { ...defaultLighting },
    appliedLighting: { ...defaultLighting }, prompt: "", uploadLabel: "Upload your own room",
  };
  returnUrl = transfer.productPage ? catalogProductReturnUrl(transfer.productPage) : configuratorReturnUrl(transfer.configurator);
  selectPhotoProduct(room.photoSelection?.transferId === transferId ? room.photoSelection : transfer);
  roomPrompt.value = room.prompt;
  $("#roomPromptCount").textContent = `${roomPrompt.value.length}/800`;
  syncLighting();
  const photoEdit = room.photoEdit;
  materialEditor.renderSelection(room.materialSelection);
  setPhoto(room.source, room.isDemo, room.items, room.uploadLabel);
  layout = mountRoomLayout($("#interiorPanel"), {
    reference: transfer.product, referenceKey: transfer.productPage || transferId, draft: room.layout,
    onSave: (draft, requirePersistence) => {
      room.layout = draft;
      return requirePersistence ? writeRoomRecord(`room:${roomId}`, room) : save();
    },
    onResult: async entry => {
      room.history.unshift({ ...entry, lighting: { ...defaultLighting } });
      await save();
      renderHistory();
    },
    onEdit: editRender, onOpen: openRender, orderUrl, imageData, preparePhoto,
    requestRender: requestLayoutRender, toast, t: roomCopy,
  });
  renderHistory();
  try {
    await importRoomProductHistory(roomId, room, transfer.productPage);
    await refreshProductHistory();
  } catch {
    toast("This browser could not save the room. Keep this tab open.");
  }
  $("#roomLoadingStatus").hidden = true;
  $("#roomModes").hidden = false;
  changeMode(url.searchParams.get("mode"), false);
  const pickerId = url.searchParams.get("layoutPick");
  try {
    const pick = pickerId ? await takeLayoutProduct(pickerId, roomId, transferId) : null;
    if (pick?.mode === "photo") {
      room.photoSelection = { ...pick.selection, transferId };
      selectPhotoProduct(room.photoSelection);
    }
    if (photoEdit?.point && Number.isFinite(photoEdit.point.x) && Number.isFinite(photoEdit.point.y)) {
      if (photoEdit.action === "material" && room.materialSelection) placeMaterialPoint(photoEdit.point.x, photoEdit.point.y);
      else if (!room.materialSelection) {
        placePoint(photoEdit.point.x, photoEdit.point.y);
        if (photoEdit.action === "add" || photoEdit.action === "replace") chooseAction(photoEdit.action, photoEdit.target);
      }
    }
    if (pickerId) {
      if (pick?.mode === "layout") await layout.addFromCatalog(pick.selection, pickerId);
      else if (pick) await writeRoomRecord(`room:${roomId}`, room);
      if (pick?.source === "catalog") {
        await rememberRoomProduct(roomId, pick.selection);
        await refreshProductHistory();
      }
      if (pick) await clearLayoutPicker(pickerId);
      url.searchParams.delete("layoutPick");
      history.replaceState(history.state, "", url);
    }
  } catch {
    toast("This browser could not save the room. Keep this tab open.");
  }
}

for (const button of $$("[data-room-product-source]")) {
  button.addEventListener("click", async () => {
    if (openingPicker || busy || layoutBusy || uploading) return;
    openingPicker = true;
    button.disabled = true;
    const { roomProductSource, roomProductMode } = button.dataset;
    try {
      if (roomProductMode === "layout") await layout.save(true);
      else await writeRoomRecord(`room:${roomId}`, room);
      location.assign(startLayoutPicker(roomProductSource, roomProductMode));
    } catch {
      toast("This browser could not save the room. Keep this tab open.");
    } finally {
      button.disabled = false;
      openingPicker = false;
    }
  });
}

const materialEditor = mountRoomMaterial($("#roomMaterial"), {
  choose: selectMaterial,
  prepareTexture: file => preparePhoto(file, { maxSide: 1024, unreadable: "Unable to open the texture." }),
  onBusy: updateAvailability,
  t: roomCopy,
});
new ResizeObserver(() => { if (action !== "material") layoutPointActions(); }).observe(canvas);
canvas.addEventListener("pointerdown", event => {
  if (event.button !== 0 || upscaleSelected || !background.complete || !background.naturalWidth ||
      event.target.closest("[data-point-action], #roomProcessing, #roomStartHint, #confirmRoomMaterial")) return;
  const box = canvas.getBoundingClientRect();
  const x = (event.clientX - box.left) * 100 / box.width;
  const y = (event.clientY - box.top) * 100 / box.height;
  if (room.materialSelection) placeMaterialPoint(x, y);
  else placePoint(x, y);
});
startHint.addEventListener("click", () => { placePoint(50, 55); chooseAction("add"); });
pointButtons.forEach(button => button.addEventListener("click", () => chooseAction(button.dataset.pointAction)));
upscaleButton.addEventListener("click", () => setUpscaleMode(!upscaleSelected));
resetButton.addEventListener("click", () => {
  if (!busy) {
    clearPoint();
    void save();
  }
});
$("#roomOrderTarget").addEventListener("change", event => {
  if (room?.photoEdit?.action === "replace") room.photoEdit.target = event.target.value;
});
background.addEventListener("load", syncPhotoDimensions);
temperature.addEventListener("input", () => updateLighting({ cctK: Number(temperature.value) }));
temperature.addEventListener("change", () => { void save(); });
$$("[data-room-time]").forEach(button => button.addEventListener("click", () => {
  updateLighting({ timeOfDay: button.dataset.roomTime });
  void save();
}));
roomPrompt.addEventListener("input", () => {
  room.prompt = roomPrompt.value;
  $("#roomPromptCount").textContent = `${roomPrompt.value.length}/800`;
  void save();
});
$("#useDemoRoom").addEventListener("click", () => {
  if (busy || uploading) return;
  version++;
  room.appliedLighting = { ...room.lighting, cctK: defaultLighting.cctK };
  setPhoto(demoRoom, true, [], "Upload your own room");
  void save();
});
$("#roomUpload").addEventListener("change", async event => {
  const input = event.target;
  const file = input.files?.[0];
  input.value = "";
  if (!file || busy) return;
  const uploadVersion = ++version;
  uploading = true;
  updateAvailability();
  setStatus("Loading the selected room photo…");
  try {
    const photo = await preparePhoto(file);
    if (uploadVersion !== version) return;
    room.appliedLighting = { ...room.lighting, cctK: defaultLighting.cctK };
    setPhoto(photo, false, [], file.name);
    if (!room.materialSelection) setStatus("New room photo loaded. Click the image, then choose Add or Replace.");
    void save();
  } catch (error) {
    if (uploadVersion === version) setStatus(error.message);
  } finally {
    if (uploadVersion === version) {
      uploading = false;
      updateAvailability();
    }
  }
});
generate.addEventListener("click", () => void renderRoom());
materialGenerate.addEventListener("click", () => void renderRoom());
$("#changeRoomConfiguration").addEventListener("click", () => showOverlay($("#roomCatalog"), true));
$$("[data-close-room-catalog]").forEach(button => button.addEventListener("click", () => showOverlay($("#roomCatalog"), false)));
$$("[data-close-render]").forEach(button => button.addEventListener("click", () => showOverlay($("#renderLightbox"), false)));
document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  for (const overlay of [$("#roomCatalog"), $("#renderLightbox")]) if (!overlay.hidden) showOverlay(overlay, false);
  materialEditor.close();
  if (upscaleSelected && !upscaleButton.disabled && !$("#roomPanel").hidden) setUpscaleMode(false);
});
const languagePicker = mountFurnitureLanguagePicker($("#roomLanguage"), language, next => {
  if (next === language) return;
  language = next;
  rememberFurnitureLanguage(language);
  const url = new URL(location.href);
  url.searchParams.set("lang", language);
  history.replaceState(history.state, "", url);
  applyLanguage();
});
$("#roomModePhoto").onclick = () => changeMode("photo");
$("#roomModePlan").onclick = () => changeMode("layout");
$("#roomModes").addEventListener("keydown", event => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const plan = event.key === "End" || (event.key !== "Home" && event.target.id === "roomModePhoto");
  changeMode(plan ? "layout" : "photo");
  $(plan ? "#roomModePlan" : "#roomModePhoto").focus();
});
watchRenderFavorites(refreshRenderFavorites);
void refreshRenderFavorites();
applyLanguage();
initialize().catch(error => { setCopy("#roomLoadingStatus", error.message); });
