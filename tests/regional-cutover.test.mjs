import assert from "node:assert/strict";
import { test } from "node:test";
import { regionalAuthApplies, regionalCutoverApplies } from "../lib/regional-cutover.ts";

test("the actual proxy Host limits regional accounts and legacy cutover to Room Design", () => {
  const options = {
    ROOM_DESIGN_REGIONAL_ACCOUNT_SITE: "https://roomdesign.com.ru",
    ROOM_DESIGN_REGIONAL_ACCOUNT_AUTHORITY: "0",
    ROOM_DESIGN_REGIONAL_ENFORCE: "1",
  };
  const previous = Object.fromEntries(Object.keys(options).map((key) => [key, process.env[key]]));
  Object.assign(process.env, options);
  const request = (host) => new Request("http://localhost:3000/api/auth/login", {
    headers: { host, "x-forwarded-host": "roomdesign.norrmobler.ru" },
  });
  try {
    assert.equal(regionalAuthApplies(request("roomdesign.com.ru")), true);
    assert.equal(regionalCutoverApplies(request("www.roomdesign.com.ru")), true);
    assert.equal(regionalAuthApplies(request("roomdesign.norrmobler.ru")), false);
    assert.equal(regionalCutoverApplies(request("ROOMDESIGN.NORRMOBLER.RU:443")), false);
    assert.equal(regionalCutoverApplies(request("configurator.norrmobler.ru")), false);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
