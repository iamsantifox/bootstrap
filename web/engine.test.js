const fs = require("fs");
const vm = require("vm");
const code = fs.readFileSync(__dirname + "/engine.js", "utf8");
const sandbox = { window: {}, crypto: require("crypto").webcrypto };
vm.createContext(sandbox);
vm.runInContext(code, sandbox);
const E = sandbox.window.ShotlistEngine;

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const project = E.parseShotList(E.SAMPLE_LIST, "HIFK Test");
assert(project.title === "HIFK Test", "title");
assert(project.categories.length >= 7, "categories " + project.categories.length);
assert(project.shots.length >= 60, "shots " + project.shots.length);
assert(project.brief.includes("Tarvitaan"), "brief: " + project.brief);
assert(project.categories.some((c) => c.name === "NORDIS – MAAN TASALTA"), "nordis category");
assert(project.categories.some((c) => c.name === "DRONE"), "drone category");
assert(!project.categories.some((c) => c.name.includes("HIFK-FILMI")), "title not a category");

const reijola = project.shots.find((s) => s.title.includes("kulma – wide"));
assert(reijola && reijola.locationKey === "reijolankatu", "reijola location");
const variants = project.shots.filter((s) => s.parentShotId === reijola.id);
assert(variants.length === 2, "variants");
assert(variants.every((v) => v.locationKey === "reijolankatu"), "variant locations");

const plan = E.planRoute(project, new Date());
assert(plan.stops.length >= 5, "stops " + plan.stops.length);
assert(plan.totalMinutes > 0, "time");

const md = E.parseShotList("B-ROLL\n[ ] Open\n[x] Done\n", null);
assert(md.shots.length === 2, "markdown shots");
assert(!md.shots[0].isCompleted && md.shots[1].isCompleted, "markdown completed");

const remaining = E.remainingInShootOrder(project, new Date());
assert(remaining.length === project.shots.length, "remaining order");
assert(E.isTimeSensitive({ title: "Vihreä valo vaihtuu punaiseksi" }), "time sensitive");
assert(E.remainingShareText(project, new Date()).includes("Töölöntori"), "share text");
assert(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(E.localDateTimeValue()), "local datetime");

console.log("engine tests passed", {
  categories: project.categories.length,
  shots: project.shots.length,
  stops: plan.stops.map((s) => s.location.name),
  total: plan.totalMinutes,
});
