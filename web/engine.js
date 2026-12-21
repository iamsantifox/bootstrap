/* Shotlist engine: parser, locations, framing, route planner. Ported from the iOS app. */

const UNMAPPED = "unmapped";

const LOCATIONS = [
  { key: "toolontori", name: "Töölöntori", lat: 60.1795, lon: 24.9245, keywords: ["töölöntori", "töölöntor", "runeberginkatu", "runebergin", "topeliuksenkatu", "topeliuksen"] },
  { key: "nordis", name: "Nordis / Helsingin jäähalli", lat: 60.1808, lon: 24.9265, keywords: ["nordis", "jäähalli", "jaahalli", "helsingin jäähalli"] },
  { key: "mannerheimintie", name: "Mannerheimintie / Yliopiston Apteekki", lat: 60.1810, lon: 24.9195, keywords: ["mannerheimintie", "mannerheimin", "apteekki", "apteekin", "yliopiston apteek"] },
  { key: "nordenskildinkatu", name: "Nordenskiöldinkatu", lat: 60.1815, lon: 24.9270, keywords: ["nordenskiöldinkatu", "nordenskiöldinkad", "nordenskildinkatu", "nordenskildinkad", "urheilukatu", "urheilukad"] },
  { key: "reijolankatu", name: "Reijolankatu", lat: 60.1788, lon: 24.9210, keywords: ["reijolankatu", "reijolankad"] },
  { key: "olympiastadion", name: "Olympiastadion", lat: 60.1850, lon: 24.9265, keywords: ["olympiastadion", "olympiastadioni", "stadionin torni"] },
  { key: "kisahalli", name: "Kisahalli", lat: 60.1835, lon: 24.9310, keywords: ["kisahalli"] },
  { key: "toolo", name: "Töölö (general)", lat: 60.1800, lon: 24.9250, keywords: ["töölö", "toolo", "kivitalo", "kaupunkitunnelma"] },
  { key: UNMAPPED, name: "Needs location", lat: 60.1802, lon: 24.9240, keywords: [] },
];

const CAMERAS = [
  { id: "fx3", name: "Sony FX3", crop: 1.0 },
  { id: "a7s3", name: "Sony A7S III", crop: 1.0 },
  { id: "r5c", name: "Canon R5 C", crop: 1.0 },
  { id: "p6k", name: "Blackmagic Pocket 6K", crop: 1.5 },
  { id: "komodo", name: "RED Komodo", crop: 1.5 },
  { id: "iphone", name: "iPhone 15 Pro", crop: 5.6 },
  { id: "drone", name: "DJI Mini 4 Pro (Drone)", crop: 5.0 },
];

const LENSES = [
  { id: "uw14", name: "14mm Ultra Wide", mm: 14, style: "wide" },
  { id: "w24", name: "24mm Wide", mm: 24, style: "wide" },
  { id: "s35", name: "35mm Standard", mm: 35, style: "medium" },
  { id: "n50", name: "50mm Normal", mm: 50, style: "medium" },
  { id: "p85", name: "85mm Portrait", mm: 85, style: "tight" },
  { id: "t135", name: "135mm Telephoto", mm: 135, style: "tight" },
  { id: "t200", name: "200mm Telephoto", mm: 200, style: "tight" },
  { id: "m100", name: "100mm Macro", mm: 100, style: "detail" },
  { id: "drone", name: "Drone Wide (24mm eq.)", mm: 24, style: "wide" },
  { id: "phoneW", name: "Phone Wide (24mm eq.)", mm: 24, style: "wide" },
  { id: "phoneT", name: "Phone Tele (77mm eq.)", mm: 77, style: "tight" },
];

const TIMES = [
  { id: "goldenHour", name: "Golden Hour", note: "Warm, directional, long shadows" },
  { id: "blueHour", name: "Blue Hour", note: "Cool, soft, even ambient" },
  { id: "midday", name: "Midday", note: "Harsh, overhead, high contrast" },
  { id: "overcastDay", name: "Overcast Day", note: "Soft, diffused, low contrast" },
  { id: "night", name: "Night", note: "Low light, artificial sources" },
  { id: "dawn", name: "Dawn", note: "Cool-to-warm transition, mist possible" },
];

const WEATHERS = [
  { id: "sunny", name: "Sunny", note: "Clear skies, strong highlights" },
  { id: "partlyCloudy", name: "Partly Cloudy", note: "Dynamic clouds, shifting light" },
  { id: "overcast", name: "Overcast", note: "Even light, muted colors" },
  { id: "rain", name: "Rain", note: "Wet surfaces, reflections, mood" },
  { id: "snow", name: "Snow", note: "Bright, high key, clean textures" },
  { id: "fog", name: "Fog", note: "Depth layers, mystery, soft edges" },
];

const FRAME_RATES = [24, 25, 30, 50, 60];
const ASPECTS = [
  { id: "16:9", w: 16, h: 9 },
  { id: "17:9", w: 17, h: 9 },
  { id: "4:3", w: 4, h: 3 },
  { id: "2.39:1", w: 2.39, h: 1 },
];

const SHOT_SIZES = [
  { id: "EWS", name: "Extreme Wide", minutes: 5 },
  { id: "WS", name: "Wide", minutes: 5 },
  { id: "MS", name: "Medium", minutes: 4 },
  { id: "CU", name: "Close-Up", minutes: 3 },
  { id: "ECU", name: "Extreme Close-Up", minutes: 2 },
  { id: "Detail", name: "Detail", minutes: 2 },
  { id: "—", name: "Unspecified", minutes: 4 },
];

const ANGLES = ["Eye Level", "Low Angle", "High Angle", "Bird's Eye", "Dutch Angle", "POV", "—"];

const SAMPLE_LIST = `HIFK-FILMI – B-ROLL / LISÄKUVAT TÖÖLÖ
Tarvitaan vielä loppuleikkausta varten mahdollisimman paljon käyttökelpoista kaupunki- ja Nordis-kuvitusta. Otetaan samoista paikoista sekä laajoja että tiukempia variaatioita, jotta leikkauksessa on oikeasti vaihtoehtoja.
DRONE
☐ Töölöntori – Runeberginkadun ja Topeliuksenkadun risteys, suoraan ylhäältä / lintuperspektiivi
☐ Samasta risteyksestä muutama vino dronekulma
☐ Liikenne risteyksessä ylhäältä
☐ Ratikat / autot / ihmiset muodostamassa liikettä kuvaan
☐ Nordis / Helsingin jäähalli – suoraan ylhäältä / lintuperspektiivi
☐ Nordis laajana ympäristöineen
☐ Nordis eri korkeuksilta ja eri ilmansuunnista
☐ Hidas lähestyminen kohti hallia
☐ Halli + Olympiastadion samassa laajassa kuvassa, jos toimii
☐ Urheilukatu / Nordenskiöldinkatu ylhäältä
☐ Liikenne ja ihmisvirta hallin ympärillä
IFK-YKSITYISKOHDAT
☐ IFK-tarrat Töölön alueella
☐ Tarrat liikennemerkeissä / pylväissä / kaupunkiympäristössä
☐ Tarrasta todella tiukka close-up
☐ Tarra + Töölö taustalla
☐ Mahdollisia muita luonnollisesti kaupungissa näkyviä HIFK-merkkejä
☐ Punainen / sininen yksityiskohta muuten neutraalissa kaupunkikuvassa
LIIKENNEVALOT
☐ Vihreä valo vaihtuu punaiseksi
☐ Punainen valo vaihtuu vihreäksi
☐ Tiukka kuva liikennevalosta
☐ Laajempi kuva, jossa valo + liikenne mukana
☐ Jalankulkijoiden valo vaihtuu
☐ Ihmiset lähtevät liikkeelle valon vaihtuessa
MANNERHEIMINTIE / NORDENSKIÖLDINKATU
☐ Yliopiston Apteekin kulma – laaja
☐ Sama kulma tiukempana
☐ Liikenne kulkee foregroundissa
☐ Ratikka ohi, jos osuu kohdalle
☐ Nordenskiöldinkadun suunta
☐ Mannerheimintien suunta
☐ Risteys ilmeeltään mahdollisimman "Töölö / Helsinki"
REIJOLANKATU
☐ Reijolankadun kulma – wide
☐ Medium
☐ Close / detail
☐ Autoja ja ratikoita liikkeessä
☐ Jalankulkijat
☐ Suojatie
☐ Liikennevalot
☐ Katukyltit
NORDIS – MAAN TASALTA
☐ Helsingin jäähalli – todella laaja establishing
☐ Halli edestä
☐ Halli sivusta
☐ Halli matalasta kuvakulmasta
☐ Halli telellä kauempaa
☐ Halli foreground-elementin läpi
☐ Nordis rakennusten / puiden välistä
☐ Sisäänkäynti
☐ Ovet
☐ Kyltit
☐ Helsingin jäähalli -teksti / tunnistettavat yksityiskohdat
☐ Urheilukadulta kohti hallia
☐ Nordenskiöldinkadulta kohti hallia
☐ Olympiastadion + Nordis samassa kuvassa
TÖÖLÖN KAUPUNKITUNNELMA
☐ Ratikka kaartaa risteyksestä
☐ Ratikkakiskot lähikuvassa
☐ Ratikkajohdot taivasta vasten
☐ Ratikka foregroundissa, Töölö taustalla
☐ Katujen nimikylttejä
☐ Töölön vanhoja kivitaloja
☐ Talojen julkisivuja ylöspäin kuvattuna
☐ Ikkunaheijastuksia
☐ Pyöräilijöitä
☐ Ihmisiä suojatiellä
☐ Kengät / jalat ylittämässä katua
☐ Autojen valot
☐ Sivupeili- / heijastuskuvia
☐ Puut ja katutila Nordiksen ympärillä
☐ Olympiastadionin torni eri kulmista
☐ Kisahalli ulkoa
☐ Stadionin ja Kisahallin ympäristön liikettä
`;

const DEFAULT_GEAR = {
  camera: "fx3",
  lens: "w24",
  timeOfDay: "goldenHour",
  weather: "partlyCloudy",
  frameRate: 25,
  aspectRatio: "16:9",
  useAutoLens: true,
};

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function lookupLocation(key) {
  return LOCATIONS.find((l) => l.key === key) || LOCATIONS.find((l) => l.key === UNMAPPED);
}

function assignableLocations() {
  return LOCATIONS.filter((l) => l.key !== UNMAPPED);
}

function lensesFor(cameraId) {
  if (cameraId === "drone") return LENSES.filter((l) => l.id === "drone");
  if (cameraId === "iphone") return LENSES.filter((l) => l.id === "phoneW" || l.id === "phoneT");
  return LENSES.filter((l) => !["drone", "phoneW", "phoneT"].includes(l.id));
}

function cameraById(id) {
  return CAMERAS.find((c) => c.id === id) || CAMERAS[0];
}

function lensById(id) {
  return LENSES.find((l) => l.id === id) || LENSES[1];
}

function categoryKeywordMatches(keyword, categoryLower) {
  if (!categoryLower.includes(keyword)) return false;
  if (categoryLower.includes(" / ") || categoryLower.includes(" – ")) {
    const segments = categoryLower.split(" / ").flatMap((s) => s.split(" – "));
    return segments.some((s) => s.includes(keyword));
  }
  return true;
}

function resolveAgainstCatalog(text) {
  const lower = text.toLowerCase();
  let best = null;
  for (const location of LOCATIONS) {
    for (const keyword of location.keywords) {
      if (lower.includes(keyword) && (!best || keyword.length > best.score)) {
        best = { key: location.key, score: keyword.length };
      }
    }
    if (lower.includes(location.name.toLowerCase()) && location.key !== UNMAPPED) {
      return location.key;
    }
  }
  return best ? best.key : null;
}

function fallbackFromCategoryName(categoryName) {
  const upper = categoryName.toUpperCase();
  const primary = categoryName.split(" / ")[0].split(" – ")[0].trim();
  const fromCatalog = resolveAgainstCatalog(primary);
  if (fromCatalog) return fromCatalog;
  if (upper.includes("REIJOLANKATU")) return "reijolankatu";
  if (upper.includes("MANNERHEIM")) return "mannerheimintie";
  if (upper.includes("NORDENSKI")) return "nordenskildinkatu";
  if (upper.includes("NORDIS")) return "nordis";
  if (upper.includes("DRONE")) return "toolontori";
  return null;
}

function resolveLocationKey(title, categoryName) {
  const titleLower = title.toLowerCase();
  const categoryLower = categoryName.toLowerCase();
  let bestTitle = null;
  let bestCategory = null;

  for (const location of LOCATIONS) {
    for (const keyword of location.keywords) {
      if (titleLower.includes(keyword)) {
        const score = keyword.length + 1000;
        if (!bestTitle || score > bestTitle.score) bestTitle = { key: location.key, score };
      }
      if (categoryKeywordMatches(keyword, categoryLower)) {
        const score = keyword.length;
        if (!bestCategory || score > bestCategory.score) bestCategory = { key: location.key, score };
      }
    }
  }

  if (bestTitle) return bestTitle.key;
  const fallback = fallbackFromCategoryName(categoryName);
  if (fallback) return fallback;
  if (bestCategory) return bestCategory.key;
  if (categoryName.toUpperCase().includes("DRONE")) return "toolontori";
  if (categoryName.toUpperCase().includes("TÖÖLÖ") || categoryName.toUpperCase().includes("IFK")) return "toolo";
  if (categoryName.toUpperCase().includes("LIIKENNE")) return "mannerheimintie";
  if (titleLower.includes("halli") || categoryLower.includes("nordis")) return "nordis";
  return UNMAPPED;
}

const VARIANT_TITLES = new Set(["medium", "close / detail", "close", "wide", "detail", "tiukempana", "laaja", "keski"]);

function isVariantTitle(title) {
  return VARIANT_TITLES.has(title.toLowerCase().trim());
}

function shotSizeFromTitle(title, categoryName) {
  const lower = title.toLowerCase();
  if (lower.includes("establishing") || lower.includes("todella laaja") || lower.includes("extreme wide") || lower === "ews") return "EWS";
  if (lower.includes("close-up") || lower.includes("close up") || lower.includes("close /") || lower === "close") return "CU";
  if (lower.includes("tiukka") || lower.includes("tiukemp") || lower.includes("ecu")) return "ECU";
  if (lower.includes("lähikuva") || lower.includes("detail") || lower === "detail") return "Detail";
  if (lower.includes("laaja") || lower.includes("wide") || lower === "wide") return "WS";
  if (lower.includes("medium") || lower === "medium" || lower.includes("keski")) return "MS";
  if (categoryName.toUpperCase().includes("DRONE")) return "WS";
  return "—";
}

function cameraAngleFromTitle(title, categoryName) {
  const lower = title.toLowerCase();
  if (lower.includes("ylhäältä") || lower.includes("lintuperspektiivi") || lower.includes("bird")) return "Bird's Eye";
  if (lower.includes("matalasta") || lower.includes("low angle")) return "Low Angle";
  if (categoryName.toUpperCase().includes("DRONE")) return "Bird's Eye";
  if (lower.includes("ylöspäin") || lower.includes("julkisivuja")) return "Low Angle";
  if (lower.includes("sivusta") || lower.includes("edestä")) return "Eye Level";
  return "—";
}

function letters(line) {
  return [...line].filter((c) => /\p{L}/u.test(c));
}

function extractShot(line) {
  const md = line.match(/^\[(x|X| )\]\s+(.+)$/) || line.match(/^\[\]\s+(.+)$/);
  if (md) {
    if (md[2] !== undefined) return { title: md[2].trim(), isCompleted: md[1].toLowerCase() === "x" };
    return { title: md[1].trim(), isCompleted: false };
  }
  for (const prefix of ["☑", "✓", "✔"]) {
    if (line.startsWith(prefix)) {
      const title = line.slice(prefix.length).trim();
      return title ? { title, isCompleted: true } : null;
    }
  }
  for (const prefix of ["☐", "-", "•", "*", "–", "—"]) {
    if (line.startsWith(prefix)) {
      const title = line.slice(prefix.length).trim();
      return title ? { title, isCompleted: false } : null;
    }
  }
  const numbered = line.match(/^\d+[\.\)]\s+(.+)$/);
  if (numbered) return { title: numbered[1].trim(), isCompleted: false };
  return null;
}

function isCategoryHeader(line) {
  if (extractShot(line)) return false;
  const ls = letters(line);
  if (!ls.length) return false;
  const upper = ls.filter((c) => c === c.toUpperCase() && c !== c.toLowerCase()).length;
  if (upper / ls.length > 0.7 && line.length < 80) return true;
  return line.endsWith(":");
}

function isBriefLine(line) {
  if (isCategoryHeader(line)) return false;
  const ls = letters(line);
  if (!ls.length) return false;
  const lower = ls.filter((c) => c === c.toLowerCase() && c !== c.toUpperCase()).length;
  return lower / ls.length > 0.4;
}

function normalizeTitle(value) {
  return value.toLowerCase().replace(/[–—]/g, "-").replace(/[^\p{L}\p{N}-]/gu, "");
}

function isLikelyDocumentTitle(line) {
  if (extractShot(line) || isBriefLine(line)) return false;
  const upper = line.toUpperCase();
  return line.length >= 28 && (line.includes(" – ") || line.includes(" / ")) && (upper.includes("FILMI") || upper.includes("B-ROLL") || upper.includes("SHOT"));
}

function isLikelyPastedTitle(line, projectTitle) {
  if (!projectTitle) return false;
  const a = normalizeTitle(line);
  const b = normalizeTitle(projectTitle);
  if (a === b) return true;
  const prefixLength = Math.min(16, b.length);
  if (prefixLength < 8) return false;
  return a.startsWith(b.slice(0, prefixLength)) || b.startsWith(a.slice(0, prefixLength));
}

function parseShotList(text, projectTitle) {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const categories = [];
  const shots = [];
  let current = null;
  let categoryOrder = 0;
  let inferredTitle = projectTitle || null;
  let brief = "";
  let hasSeenCategory = false;
  let shotOrder = 0;
  let lastRootId = null;
  let skippedTitle = !projectTitle;
  let orphan = null;

  for (const line of lines) {
    const parsed = extractShot(line);
    if (parsed) {
      let category = current;
      if (!category) {
        if (!orphan) {
          orphan = { id: uid(), name: "UNCATEGORIZED", sortOrder: -1 };
          categories.unshift(orphan);
        }
        category = orphan;
        hasSeenCategory = true;
      }
      let parentId = null;
      let locationKey = resolveLocationKey(parsed.title, category.name);
      let shotSize = shotSizeFromTitle(parsed.title, category.name);
      let cameraAngle = cameraAngleFromTitle(parsed.title, category.name);

      if (isVariantTitle(parsed.title) && lastRootId) {
        parentId = lastRootId;
        const parent = shots.find((s) => s.id === lastRootId);
        if (parent) {
          locationKey = parent.locationKey || locationKey;
          cameraAngle = parent.cameraAngle === "—" ? cameraAngle : parent.cameraAngle;
          switch (parsed.title.toLowerCase()) {
            case "medium":
            case "keski":
              shotSize = "MS";
              break;
            case "wide":
            case "laaja":
              shotSize = "WS";
              break;
            case "close / detail":
            case "close":
            case "detail":
            case "tiukempana":
              shotSize = "CU";
              break;
            default:
              break;
          }
        }
      }

      const shot = {
        id: uid(),
        title: parsed.title,
        isCompleted: parsed.isCompleted,
        notes: "",
        categoryId: category.id,
        parentShotId: parentId,
        locationKey,
        shotSize,
        cameraAngle,
        sortOrder: shotOrder++,
        framingSettings: null,
      };
      shots.push(shot);
      if (!parentId) lastRootId = shot.id;
      continue;
    }

    if (!inferredTitle && !hasSeenCategory) {
      inferredTitle = line;
      skippedTitle = true;
      continue;
    }
    if (!skippedTitle && !hasSeenCategory && (isLikelyPastedTitle(line, projectTitle) || isLikelyDocumentTitle(line))) {
      skippedTitle = true;
      continue;
    }
    if (!hasSeenCategory && isBriefLine(line)) {
      brief = brief ? `${brief}\n${line}` : line;
      continue;
    }
    if (isCategoryHeader(line)) {
      const category = { id: uid(), name: line.replace(/:$/, ""), sortOrder: categoryOrder++ };
      categories.push(category);
      current = category;
      hasSeenCategory = true;
      lastRootId = null;
    }
  }

  if (orphan && categories.length > 1) {
    const index = categories.findIndex((c) => c.id === orphan.id);
    const [moved] = categories.splice(index, 1);
    moved.sortOrder = categoryOrder;
    categories.push(moved);
  }

  return {
    id: uid(),
    title: inferredTitle || "Shot List",
    brief,
    createdAt: new Date().toISOString(),
    categories,
    shots,
    routeStartLocationKey: "toolontori",
    customRouteOrder: null,
  };
}

function metersBetween(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function estimatedMinutes(shot, categoryName) {
  if ((categoryName || "").toUpperCase().includes("DRONE")) return 8;
  const lower = shot.title.toLowerCase();
  if (lower.includes("valo vaihtuu") || lower.includes("liikennevalo")) return 10;
  const size = SHOT_SIZES.find((s) => s.id === shot.shotSize);
  return size ? size.minutes : 4;
}

function sizeOrder(size) {
  return { EWS: 0, WS: 1, MS: 2, CU: 3, ECU: 4, Detail: 5, "—": 2 }[size] ?? 2;
}

function nearestNeighbor(keys, startKey) {
  if (!keys.length) return [];
  const remaining = new Set(keys);
  const start = lookupLocation(startKey);
  let currentKey;
  if (remaining.has(startKey)) currentKey = startKey;
  else {
    currentKey = [...remaining].sort((a, b) => metersBetween(start, lookupLocation(a)) - metersBetween(start, lookupLocation(b)))[0];
  }
  const ordered = [currentKey];
  remaining.delete(currentKey);
  while (remaining.size) {
    const current = lookupLocation(currentKey);
    const next = [...remaining].sort((a, b) => metersBetween(current, lookupLocation(a)) - metersBetween(current, lookupLocation(b)))[0];
    ordered.push(next);
    remaining.delete(next);
    currentKey = next;
  }
  return ordered;
}

function planRoute(project, startTime) {
  const startKey = project.routeStartLocationKey || "toolontori";
  const buckets = {};
  for (const shot of project.shots) {
    if (shot.isCompleted) continue;
    const category = project.categories.find((c) => c.id === shot.categoryId);
    const key = shot.locationKey || resolveLocationKey(shot.title, category ? category.name : "") || UNMAPPED;
    (buckets[key] ||= []).push({ shot, categoryName: category ? category.name : "" });
  }
  const keys = Object.keys(buckets);
  let ordered;
  if (project.customRouteOrder && project.customRouteOrder.length) {
    ordered = project.customRouteOrder.filter((k) => keys.includes(k));
    const missing = keys.filter((k) => !ordered.includes(k) && k !== UNMAPPED);
    if (missing.length) ordered = ordered.concat(nearestNeighbor(missing, ordered[ordered.length - 1] || startKey));
    if (keys.includes(UNMAPPED) && !ordered.includes(UNMAPPED)) ordered.push(UNMAPPED);
  } else {
    ordered = nearestNeighbor(keys.filter((k) => k !== UNMAPPED), startKey);
    if (keys.includes(UNMAPPED)) ordered.push(UNMAPPED);
  }

  const start = new Date(startTime);
  let previous = lookupLocation(startKey);
  let cumulative = 0;
  let first = true;
  const stops = [];

  for (const key of ordered) {
    const location = lookupLocation(key);
    const bucket = buckets[key];
    if (!bucket) continue;
    let walk = 0;
    if (key === UNMAPPED) walk = first ? 0 : 5;
    else if (first) walk = location.key === previous.key ? 0 : Math.max(1, Math.ceil(metersBetween(previous, location) / 83));
    else if (previous.key === UNMAPPED) walk = 5;
    else walk = Math.max(1, Math.ceil(metersBetween(previous, location) / 83));

    const sorted = [...bucket].sort((a, b) => {
      const ap = a.shot.parentShotId ? 1 : 0;
      const bp = b.shot.parentShotId ? 1 : 0;
      if (ap !== bp) return ap - bp;
      const as = sizeOrder(a.shot.shotSize);
      const bs = sizeOrder(b.shot.shotSize);
      if (as !== bs) return as - bs;
      return a.shot.sortOrder - b.shot.sortOrder;
    });
    const shoot = sorted.reduce((sum, item) => sum + estimatedMinutes(item.shot, item.categoryName), 0);
    const arrival = new Date(start.getTime() + cumulative * 60000);
    cumulative += walk + shoot;
    stops.push({
      key: location.key,
      location,
      shots: sorted.map((i) => i.shot),
      order: stops.length + 1,
      walkMinutes: walk,
      shootMinutes: shoot,
      arrival,
    });
    previous = location;
    first = false;
  }

  const walkTotal = stops.reduce((s, x) => s + x.walkMinutes, 0);
  const shootTotal = stops.reduce((s, x) => s + x.shootMinutes, 0);
  return {
    stops,
    walkTotal,
    shootTotal,
    totalMinutes: walkTotal + shootTotal,
    startTime: start,
    endTime: new Date(start.getTime() + (walkTotal + shootTotal) * 60000),
  };
}

function formatDuration(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

function formatClock(date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function inferStyle(shot) {
  if (["EWS", "WS"].includes(shot.shotSize)) return "wide";
  if (shot.shotSize === "MS") return "medium";
  if (["CU", "ECU"].includes(shot.shotSize)) return "tight";
  if (shot.shotSize === "Detail") return "detail";
  const lower = shot.title.toLowerCase();
  if (["close-up", "close up", "close /", "tiukka", "lähikuva", "yksityiskohta", "teksti", "kengät", "jalat"].some((k) => lower.includes(k))) return "detail";
  if (["laaja", "wide", "establishing", "ympäristö", "lintuperspektiivi", "ylhäältä", "bird", "overview", "samassa kuvassa"].some((k) => lower.includes(k))) return "wide";
  if (["tiukemp", "tighter", "tele", "foreground", "sivusta", "edestä"].some((k) => lower.includes(k))) return "tight";
  if (lower.includes("medium") || lower.includes("keski")) return "medium";
  return "medium";
}

function suggestFraming(shot, settings) {
  const available = lensesFor(settings.camera);
  const effective = { ...settings };
  if (!available.some((l) => l.id === effective.lens)) effective.lens = available[0].id;
  const style = inferStyle(shot);
  let lens = lensById(effective.lens);
  if (effective.useAutoLens) {
    if (style === "wide") lens = available.find((l) => l.style === "wide") || available[0];
    else if (style === "medium") lens = available.find((l) => l.style === "medium") || available[0];
    else if (style === "tight") lens = available.find((l) => l.style === "tight") || available[available.length - 1];
    else lens = available.find((l) => l.id === "m100") || available[available.length - 1];
  }
  const camera = cameraById(effective.camera);
  const time = TIMES.find((t) => t.id === effective.timeOfDay) || TIMES[0];
  const weather = WEATHERS.find((w) => w.id === effective.weather) || WEATHERS[0];
  const lower = shot.title.toLowerCase();

  let aperture = "f/4";
  let iso = "400";
  let nd = null;
  if (effective.timeOfDay === "goldenHour" && effective.weather === "sunny") { aperture = "f/4 – f/5.6"; iso = "100–200"; nd = "ND 0.6 optional"; }
  else if (effective.timeOfDay === "goldenHour") { aperture = "f/2.8 – f/4"; iso = "200–400"; }
  else if (effective.timeOfDay === "blueHour") { aperture = "f/2 – f/2.8"; iso = "800–1600"; }
  else if (effective.timeOfDay === "midday" && effective.weather === "sunny") { aperture = "f/5.6 – f/8"; iso = "100"; nd = "ND 1.2 – ND 1.8"; }
  else if (effective.timeOfDay === "midday") { aperture = "f/4 – f/5.6"; iso = "200–400"; nd = "ND 0.6"; }
  else if (effective.timeOfDay === "overcastDay" || effective.weather === "overcast") { aperture = "f/2.8 – f/4"; iso = "400–800"; }
  else if (effective.timeOfDay === "night") { aperture = "f/1.4 – f/2"; iso = "1600–6400"; }
  else if (effective.weather === "fog") { aperture = "f/2.8 – f/4"; iso = "400–800"; }
  else if (effective.weather === "rain") { aperture = "f/2.8 – f/4"; iso = "400–800"; }
  else if (effective.weather === "snow") { aperture = "f/5.6 – f/8"; iso = "100–200"; nd = "ND 0.3 – ND 0.6"; }

  if (effective.frameRate >= 50) {
    if (nd) nd = `${nd} — reduce 1–2 stops for ${effective.frameRate}fps`;
    else if (effective.timeOfDay === "midday" || effective.timeOfDay === "goldenHour") nd = `ND optional at ${effective.frameRate}fps (faster shutter)`;
    iso = `Raise ISO ~1 stop vs ${Math.floor(effective.frameRate / 2)}fps if needed`;
  }

  const notes = [`Framing style: ${style}`, `Aspect ratio: ${effective.aspectRatio}`];
  if (lower.includes("drone") || lower.includes("ylhäältä") || lower.includes("lintu")) {
    notes.push("Top-down: keep subject near intersection of thirds");
    notes.push(`Watch for shadow direction at ${time.name.toLowerCase()}`);
  }
  if (lower.includes("liikenne") || lower.includes("traffic") || lower.includes("ratikka")) {
    notes.push("Leave space in direction of movement");
    notes.push("Use shutter drag for motion streaks if desired");
  }
  if (lower.includes("foreground") || lower.includes("läpi")) notes.push("Place foreground element in lower third, subject in background");
  if (lower.includes("valo vaihtuu") || lower.includes("liikennevalo")) notes.push("Expose for the light transition moment; allow 2–3 cycles");
  else if (lower.includes("valo") || lower.includes("light")) notes.push("Expose for the light source transition moment");
  if (lower.includes("heijast") || lower.includes("peili")) notes.push("Angle camera to catch reflections without flare");
  if (style === "wide") notes.push("Include environmental context and depth layers");
  else if (style === "detail") notes.push("Fill frame with subject; minimal dead space");
  if (notes.length <= 2) notes.push("Use rule of thirds; balance foreground and background");

  let horizon = "low";
  if (shot.cameraAngle === "Bird's Eye" || lower.includes("ylhäältä") || lower.includes("drone") || lower.includes("lintu") || style === "detail") horizon = "none";
  else if (style === "wide") horizon = "center";

  let subject = "ruleOfThirdsLeft";
  if (lower.includes("foreground")) subject = "foregroundLeft";
  else if (lower.includes("liikenne") || lower.includes("ratikka")) subject = "leadingLines";
  else if (style === "detail") subject = "center";

  let movement = "Static tripod shot for consistency";
  if (lower.includes("hidas lähestyminen") || lower.includes("slow approach")) movement = "Slow dolly or drone push-in toward subject";
  else if (lower.includes("liike") || lower.includes("liikkeessä") || lower.includes("traffic")) movement = "Static camera; let subject move through frame";
  else if (lens.style === "wide") movement = "Subtle pan or slow reveal to add energy";

  const lighting = `${time.note}. ${weather.note}.${lower.includes("valo vaihtuu") ? " Time the shot for the light change moment." : ""}`;
  const effectiveFL = camera.id === "drone" || camera.id === "iphone"
    ? lens.name
    : camera.crop === 1
      ? `${lens.mm}mm`
      : `${lens.mm}mm (${Math.round(lens.mm * camera.crop)}mm equiv.)`;

  return {
    lens,
    effectiveFL,
    aperture,
    shutter: `1/${effective.frameRate * 2}s (180°)`,
    iso,
    nd,
    notes,
    style,
    horizon,
    subject,
    movement,
    lighting,
  };
}

function mapsUrl(location) {
  return `https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lon}&travelmode=walking`;
}

function localDateTimeValue(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function isTimeSensitive(shot) {
  const lower = shot.title.toLowerCase();
  return lower.includes("valo vaihtuu") || lower.includes("liikennevalo") || lower.includes("ratikka") || lower.includes("jos osuu");
}

function remainingInShootOrder(project, startTime) {
  const plan = planRoute(project, startTime);
  return plan.stops.flatMap((stop) => stop.shots.map((shot) => ({ shot, stop })));
}

function remainingShareText(project, startTime) {
  const plan = planRoute(project, startTime);
  const lines = [
    project.title,
    `${project.shots.filter((s) => !s.isCompleted).length} remaining · ${formatDuration(plan.totalMinutes)}`,
    "",
  ];
  for (const stop of plan.stops) {
    lines.push(`${stop.order}. ${stop.location.name} (${stop.shootMinutes}m)`);
    for (const shot of stop.shots) {
      lines.push(`  ☐ ${shot.title}${shot.shotSize !== "—" ? ` [${shot.shotSize}]` : ""}`);
    }
    lines.push("");
  }
  return lines.join("\n");
}

window.ShotlistEngine = {
  UNMAPPED,
  LOCATIONS,
  CAMERAS,
  LENSES,
  TIMES,
  WEATHERS,
  FRAME_RATES,
  ASPECTS,
  SHOT_SIZES,
  ANGLES,
  SAMPLE_LIST,
  DEFAULT_GEAR,
  parseShotList,
  planRoute,
  suggestFraming,
  lookupLocation,
  assignableLocations,
  lensesFor,
  formatDuration,
  formatClock,
  mapsUrl,
  estimatedMinutes,
  localDateTimeValue,
  isTimeSensitive,
  remainingInShootOrder,
  remainingShareText,
};
