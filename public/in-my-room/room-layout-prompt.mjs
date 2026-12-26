// Interior rendering brief for the room planner.
export function promptForPlan(planRender, userPrompt) {
  const room = planRender.room || {};
  const items = Array.isArray(planRender.items) ? planRender.items.slice(0, 40) : [];
  const neutralFurniture = {
    armchair: "a stylish contemporary lounge armchair with a clearly visible upholstered seat, supportive backrest and two armrests; elegant residential proportions; never a cube, stool or schematic block",
    chair: "a refined contemporary dining chair with a real seat, backrest and slender legs; comfortable residential proportions; never a cube or plan symbol",
    ottoman: "a softly upholstered contemporary ottoman or pouf with rounded, realistic furniture detailing",
    "dining-table": "a restrained contemporary dining table with a slim tabletop and structurally plausible legs or pedestal",
    "coffee-table": "an elegant low contemporary coffee table with a thin top and refined base",
    rug: "a premium low-pile area rug with subtle texture and a clean neutral finish",
    bed: "a contemporary upholstered bed with a full mattress, soft headboard, bedding and pillows",
    cabinet: "a refined contemporary storage cabinet with realistic doors, joins and a discreet base",
    plant: "a natural indoor plant with believable leaves in a simple contemporary planter",
    pendant: "a ceiling-suspended light fixture with a realistic canopy and suspension",
    "ceiling-light": "a compact light fixture mounted directly to the ceiling",
  };
  const itemBrief = items.map((item, index) => {
    const type = item.type || item.kind || "furniture";
    const appearance = item.referenceName
      ? `match its supplied visual reference exactly (${item.referenceName})`
      : neutralFurniture[type] || `choose a neutral, stylish and contemporary real-world ${item.name || item.kind || "furniture item"}`;
    const position = item.mounting ? "ceiling anchor above the plan point" : "plan position";
    return `${index + 1}. ${item.name || item.kind || "Furniture"}: ${Math.round(item.width || 0)} × ${Math.round(item.depth || 0)} mm; ${position} ${Math.round(item.x || 0)}% from the left and ${Math.round(item.y || 0)}% from the top; rotation ${Math.round(item.rotation || 0)} degrees; appearance: ${appearance}; upholstery: ${String(item.upholstery || 'neutral premium materials').slice(0,100)}.`;
  }).join("\n");
  const references = Array.isArray(planRender.referenceManifest) ? planRender.referenceManifest.slice(0, 8).map(item => `Image ${Math.round(item.imageNumber || 0)}: ${item.role || "visual reference"}${item.name ? ` (${item.name})` : ""}.`).join("\n") : "";
  const camera = planRender.camera
    ? `Use the camera marker only as a ground-plan location and horizontal viewing direction: place the lens at human eye height, ${Math.round(planRender.camera.height || 1500)} mm above the floor, at plan coordinates ${Math.round(planRender.camera.x || 0)}% from the left and ${Math.round(planRender.camera.y || 0)}% from the top, facing azimuth ${Math.round(planRender.camera.rotation || 0)} degrees. Keep the lens level and facing horizontally into the room.`
    : "Choose a natural human eye-level camera approximately 1500 mm above the floor, with a level horizontal view into the room.";
  const direction = String(userPrompt || "").replace(/\0/g, "").trim().slice(0, 1000);
  return [
    "Image 1 is only an authoritative technical floor plan. Convert it into one photorealistic interior photograph seen from normal human standing eye level.",
    `The room is ${Math.round(room.width || 6000)} × ${Math.round(room.length || 4500)} mm. Preserve these proportions, circulation paths, relative item positions, orientations and sizes.`,
    "The plan is the source of truth only for footprint, position, orientation and size. Its coloured icons are abstract diagram symbols, not appearance references. Never reproduce their blocky shapes, colours, outlines, top-view graphics or cube-like geometry in the final furniture.",
    "Do not add large furniture absent from the plan and do not remove planned items. When an item has no supplied visual reference, realise it as neutral, stylish, contemporary residential furniture with believable construction, materials and proportions.",
    "Make the room gently lived-in with a little styling: a casually draped throw, a few textured cushions, books, simple ceramics, and one or two discreet indoor plants where circulation space permits. These are small styling accents, not extra furniture. Keep planned furniture, upholstery, exact silhouettes, proportions and positions clearly visible. Avoid clutter, excessive staging, people and pets.",
    itemBrief,
    references || "Use furniture appropriate to the listed categories and dimensions.",
    "Subsequent images are mandatory visual references. Furniture references define exact silhouette, modules, upholstery, seams, colour and distinctive details; floor and wall references define only their corresponding surface finish.",
    camera,
    "CAMERA REQUIREMENT: the final image must be photographed at human eye level with a level lens. No overhead view, no bird's-eye view, no top-down view, no high-angle view, no isometric view and no ceiling-mounted camera. Do not show the technical plan itself.",
    direction || "Use a calm premium residential interior with light walls, natural wood flooring and daylight.",
    "Keep all objects proportional to the room. Match realistic perspective, lighting, material response and contact shadows. No people, no text, no logos, no watermark.",
  ].filter(Boolean).join("\n");
}
