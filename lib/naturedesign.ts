export const naturedesignWebsite = "https://naturedesign.com/en";

export function naturedesignEnabled() {
  return process.env.NODE_ENV === "production"
    ? process.env.ROOM_DESIGN_NATUREDESIGN_ENABLED === "1"
    : process.env.NODE_ENV === "development" && process.env.ROOM_DESIGN_NATUREDESIGN_PREVIEW === "1";
}
