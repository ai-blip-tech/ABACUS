import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { request } from "node:http";

const report = JSON.parse(await readFile(process.env.ROOM_DESIGN_STAGE_MEDIA_INDEX, "utf8"));
assert.ok(report.files.length > 1000);
const samples = [
  ["catalog-brand-photos/", "/catalog-brand-photos/", undefined],
  ["planner/tables/", "/_next/static/room-design-planner/tables/", undefined],
  ["cabinet-library/" + report.cabinetRevision + "/", "/api/cabinet-library/" + report.cabinetRevision + "/", undefined],
  ["vankov-configurator/models/", "/vankov-configurator/models/", "configurator.norrmobler.ru"],
  ["vankov-configurator/swatches/", "/vankov-configurator/swatches/", "configurator.norrmobler.ru"],
  ["giovannetti-configurator/models/", "/giovannetti-configurator/models/", "roomdesign.com.ru"],
  ["giovannetti-configurator/swatches/", "/giovannetti-configurator/swatches/", "roomdesign.com.ru"],
];
for (const [prefix, route, host] of samples) {
  const item = report.files.find(file => file.path.startsWith(prefix) && /\.(?:glb|jpg|webp)$/.test(file.path));
  assert.ok(item, prefix);
  const url = new URL(route + item.path.slice(prefix.length).split("/").map(encodeURIComponent).join("/"), "http://127.0.0.1:3904");
  await new Promise((resolve, reject) => {
    const call = request(url, { headers: host ? { host } : {}, signal: AbortSignal.timeout(35_000) }, response => {
      response.on("error", reject);
      let size = 0;
      response.on("data", chunk => { size += chunk.length; });
      response.on("end", () => {
        try {
          assert.equal(response.statusCode, 200, url.pathname);
          assert.equal(response.headers["x-room-design-asset-source"], "s3-petersburg-stage", url.pathname);
          assert.equal(size, item.bytes, url.pathname);
          console.log("S3 staging loaded", url.pathname);
          resolve();
        } catch (error) { reject(error); }
      });
    });
    call.on("error", reject);
    call.end();
  });
}
