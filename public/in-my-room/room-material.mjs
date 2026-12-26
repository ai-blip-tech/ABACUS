const defaultColor = "#9C725A";
const clamp = value => Math.max(0, Math.min(1, value));

function readColor(value) {
  const hex = value.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(hex)) return "#" + [...hex].map(char => char.repeat(2)).join("").toUpperCase();
  return /^[0-9a-f]{6}$/i.test(hex) ? "#" + hex.toUpperCase() : undefined;
}

function hexToHsv(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255);
  const max = Math.max(r, g, b);
  const delta = max - Math.min(r, g, b);
  const hue = !delta ? 0 : max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta;
  return { hue: (hue * 60 + 360) % 360, saturation: max ? delta / max : 0, value: max };
}

function hsvToHex({ hue, saturation, value }) {
  const chroma = value * saturation;
  const part = hue / 60;
  const middle = chroma * (1 - Math.abs(part % 2 - 1));
  const [r, g, b] = [
    [chroma, middle, 0], [middle, chroma, 0], [0, chroma, middle],
    [0, middle, chroma], [middle, 0, chroma], [chroma, 0, middle],
  ][Math.floor(part) % 6];
  return "#" + [r, g, b].map(channel => Math.round((channel + value - chroma) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function mountRoomMaterial(root, { choose, prepareTexture, onBusy, t }) {
  const $ = selector => root.querySelector(selector);
  const toggle = $("#roomMaterialToggle");
  const panel = $("#roomMaterialOptions");
  const spectrum = $("#roomMaterialSpectrum");
  const hue = $("#roomMaterialHue");
  const hex = $("#roomMaterialHex");
  const file = $("#roomMaterialFile");
  const color = $("#useRoomMaterialColor");
  const upload = $("#uploadRoomMaterial");
  const clear = $("#clearRoomMaterial");
  const active = $("#roomMaterialActive");
  const message = $("#roomMaterialMessage");
  let current = hexToHsv(defaultColor);
  let locked = false, loading = false;
  let error = "";

  function showMessage(value = "") {
    error = value;
    message.textContent = value ? t(value) : "";
  }

  function open(visible) {
    panel.hidden = !visible;
    toggle.setAttribute("aria-expanded", String(visible));
  }

  function renderDraft(value = hsvToHex(current)) {
    hex.value = value;
    hue.value = Math.floor(current.hue);
    spectrum.style.setProperty("--material-hue", current.hue);
    const handle = spectrum.firstElementChild;
    handle.style.left = `${current.saturation * 100}%`;
    handle.style.top = `${(1 - current.value) * 100}%`;
    handle.style.backgroundColor = value;
    spectrum.setAttribute("aria-valuenow", String(Math.round(current.saturation * 100)));
  }

  function renderSelection(selection) {
    active.hidden = !selection;
    if (!selection) return;
    const isColor = selection.kind === "color";
    const preview = $("#roomActiveMaterialColor");
    const texture = $("#roomActiveMaterialTexture");
    preview.hidden = !isColor;
    texture.hidden = isColor;
    if (isColor) {
      preview.style.backgroundColor = selection.hex;
      texture.removeAttribute("src");
    } else if (texture.getAttribute("src") !== selection.image) {
      texture.src = selection.image;
    }
    $("#roomActiveMaterialLabel").textContent = t(isColor ? "Selected color" : "Selected texture");
    $("#roomActiveMaterialValue").textContent = isColor ? selection.hex : selection.name;
  }

  function setDisabled(value) {
    locked = value;
    for (const control of [toggle, hue, hex, file, color, upload, clear]) control.disabled = value || loading;
    spectrum.setAttribute("aria-disabled", String(value || loading));
  }

  function pointColor(event) {
    const box = spectrum.getBoundingClientRect();
    current.saturation = clamp((event.clientX - box.left) / box.width);
    current.value = clamp(1 - (event.clientY - box.top) / box.height);
    showMessage();
    renderDraft();
  }

  toggle.onclick = () => open(panel.hidden);
  spectrum.onpointerdown = event => {
    if (locked || loading || event.button !== 0) return;
    spectrum.setPointerCapture(event.pointerId);
    pointColor(event);
  };
  spectrum.onpointermove = event => {
    if (!locked && !loading && spectrum.hasPointerCapture(event.pointerId)) pointColor(event);
  };
  spectrum.onkeydown = event => {
    const steps = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, .02], ArrowDown: [0, -.02] };
    const step = steps[event.key];
    if (!step || locked || loading) return;
    event.preventDefault();
    current.saturation = clamp(current.saturation + step[0]);
    current.value = clamp(current.value + step[1]);
    showMessage();
    renderDraft();
  };
  hue.oninput = () => {
    current.hue = Number(hue.value);
    showMessage();
    renderDraft();
  };
  hex.oninput = () => {
    const value = /^#?[0-9a-f]{6}$/i.test(hex.value) ? readColor(hex.value) : undefined;
    showMessage();
    if (value) { current = hexToHsv(value); renderDraft(value); }
  };
  hex.onkeydown = event => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    color.click();
  };
  color.onclick = () => {
    const value = readColor(hex.value);
    if (!value) { showMessage("Enter a valid HEX color."); hex.focus(); return; }
    choose({ kind: "color", hex: value });
    open(false);
    toggle.focus();
  };

  upload.onclick = () => file.click();
  file.onchange = async () => {
    const image = file.files?.[0];
    file.value = "";
    if (!image || locked || loading) return;
    loading = true;
    setDisabled(locked);
    onBusy();
    showMessage("Loading texture…");
    try {
      const prepared = await prepareTexture(image);
      choose({ kind: "texture", name: image.name, image: prepared });
      showMessage();
      open(false);
    } catch (failure) {
      showMessage(failure.message);
    } finally {
      loading = false;
      setDisabled(locked);
      onBusy();
      if (panel.hidden) toggle.focus();
    }
  };
  clear.onclick = () => { choose(undefined); toggle.focus(); };
  renderDraft();
  return {
    renderSelection, setDisabled, close: () => open(false),
    get loading() { return loading; },
    translate(selection) { renderSelection(selection); showMessage(error); },
  };
}

export function roomMaterialReference(selection) {
  if (selection.kind === "texture") return selection.image;
  const swatch = document.createElement("canvas");
  swatch.width = swatch.height = 256;
  const context = swatch.getContext("2d");
  context.fillStyle = selection.hex;
  context.fillRect(0, 0, swatch.width, swatch.height);
  return swatch.toDataURL("image/png");
}

export function roomMaterialInstruction(selection, brief) {
  const instruction = selection.kind === "color"
    ? `Recolor only the complete object or bounded architectural surface containing the exact marker centre to ${selection.hex}. Match the flat color swatch in image 3 while preserving the target's original texture, pattern relief and finish, with the existing highlights and shadows.`
    : "Transfer the color, texture, relief and finish from image 3 to the complete object or bounded architectural surface containing the exact marker centre. Follow its perspective and seams.";
  return [
    instruction,
    "Keep adjacent objects and surfaces, the rest of the image, and its lighting unchanged. Use visible boundaries to separate the marked object or surface from its surroundings. For furniture, keep distinct frames, legs, hardware and deep gaps intact where they are separate from the clicked material.",
    brief ? `User's preference for the marked surface only: ${brief}` : "",
  ].filter(Boolean).join(" ");
}
