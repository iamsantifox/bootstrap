(() => {
  const E = window.ShotlistEngine;
  const STORE_KEY = "shotlist.web.v1";

  const state = loadState();
  let tab = "shots";
  let search = "";
  let incompleteOnly = false;
  let expanded = new Set();
  let detailShotId = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    const project = E.parseShotList(E.SAMPLE_LIST, "HIFK-FILMI – B-ROLL Töölö");
    return {
      projects: [project],
      selectedId: project.id,
      gear: { ...E.DEFAULT_GEAR },
      routeStart: new Date().toISOString().slice(0, 16),
    };
  }

  function save() {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  }

  function project() {
    return state.projects.find((p) => p.id === state.selectedId) || state.projects[0];
  }

  function $(id) { return document.getElementById(id); }

  function setTab(next) {
    tab = next;
    document.querySelectorAll(".tab").forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tab));
    document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("active", el.id === `screen-${tab}`));
    render();
  }

  function render() {
    const p = project();
    $("app-title").textContent = p ? p.title : "Shotlist";
    $("app-sub").textContent = p ? `${p.shots.filter((s) => s.isCompleted).length}/${p.shots.length} shots` : "Import a list to begin";
    renderShots();
    renderRoute();
    renderImport();
    renderGear();
    renderDetail();
  }

  function renderShots() {
    const el = $("screen-shots");
    const p = project();
    if (!p) {
      el.innerHTML = `<div class="empty">No shot list yet.<br><br><button class="btn" id="go-import">Import a list</button></div>`;
      $("go-import")?.addEventListener("click", () => setTab("import"));
      return;
    }
    if (!expanded.size) p.categories.forEach((c) => expanded.add(c.id));

    const done = p.shots.filter((s) => s.isCompleted).length;
    const unmapped = p.shots.filter((s) => !s.isCompleted && (!s.locationKey || s.locationKey === E.UNMAPPED)).length;
    const q = search.toLowerCase();

    let html = "";
    if (p.brief) html += `<div class="brief">${escapeHtml(p.brief)}</div>`;
    if (unmapped) html += `<div class="banner">${unmapped} shots need a location. Open a shot to assign one.</div>`;
    html += `<div class="stat"><div>${done} of ${p.shots.length} shots · ${Math.round((done / Math.max(1, p.shots.length)) * 100)}%</div><div class="progress"><span style="width:${(done / Math.max(1, p.shots.length)) * 100}%"></span></div></div>`;
    html += `<input class="search" id="search" placeholder="Search shots" value="${escapeAttr(search)}" />`;
    html += `<button class="btn secondary" id="toggle-incomplete">${incompleteOnly ? "Show all shots" : "Show remaining only"}</button>`;

    const cats = [...p.categories].sort((a, b) => a.sortOrder - b.sortOrder);
    for (const cat of cats) {
      let roots = p.shots.filter((s) => s.categoryId === cat.id && !s.parentShotId).sort((a, b) => a.sortOrder - b.sortOrder);
      if (incompleteOnly) {
        roots = roots.filter((s) => !s.isCompleted || p.shots.some((v) => v.parentShotId === s.id && !v.isCompleted));
      }
      if (q) {
        roots = roots.filter((s) => s.title.toLowerCase().includes(q) || p.shots.some((v) => v.parentShotId === s.id && v.title.toLowerCase().includes(q)));
      }
      if (!roots.length) continue;
      const all = p.shots.filter((s) => s.categoryId === cat.id);
      html += `<button class="cat-head" data-cat="${cat.id}"><span>${escapeHtml(cat.name)}</span><span>${all.filter((s) => s.isCompleted).length}/${all.length}</span></button>`;
      if (expanded.has(cat.id) || q) {
        for (const shot of roots) html += shotRow(p, shot, cat.name);
      }
    }
    el.innerHTML = html;
    $("search").addEventListener("input", (e) => { search = e.target.value; renderShots(); });
    $("toggle-incomplete").addEventListener("click", () => { incompleteOnly = !incompleteOnly; renderShots(); });
    el.querySelectorAll("[data-cat]").forEach((btn) => btn.addEventListener("click", () => {
      const id = btn.dataset.cat;
      if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
      renderShots();
    }));
    bindShotClicks(el);
  }

  function shotRow(p, shot, categoryName) {
    const variants = p.shots.filter((s) => s.parentShotId === shot.id).sort((a, b) => a.sortOrder - b.sortOrder);
    return `<div class="row">${shotBlock(shot, categoryName, false)}${variants.map((v) => shotBlock(v, categoryName, true)).join("")}</div>`;
  }

  function shotBlock(shot, categoryName, variant) {
    const loc = E.lookupLocation(shot.locationKey);
    return `<div class="${variant ? "variant" : "shot"}">
      <button class="check ${shot.isCompleted ? "on" : ""}" data-toggle="${shot.id}" aria-label="Toggle shot"></button>
      <button class="linkish shot-body" data-open="${shot.id}">
        <div class="shot-title ${shot.isCompleted ? "done" : ""}">${variant ? "↳ " : ""}${escapeHtml(shot.title)}</div>
        <div class="meta">${shot.shotSize !== "—" ? `<span class="chip">${shot.shotSize}</span>` : ""}${shot.cameraAngle !== "—" && !variant ? `<span class="chip">${shot.cameraAngle}</span>` : ""}</div>
        <div class="sub">${loc && loc.key !== E.UNMAPPED ? loc.name : "Needs location"} · ${categoryName}</div>
        ${shot.notes ? `<div class="sub">${escapeHtml(shot.notes)}</div>` : ""}
      </button>
    </div>`;
  }

  function bindShotClicks(root) {
    root.querySelectorAll("[data-toggle]").forEach((btn) => btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const p = project();
      const shot = p.shots.find((s) => s.id === btn.dataset.toggle);
      if (!shot) return;
      shot.isCompleted = !shot.isCompleted;
      save();
      render();
    }));
    root.querySelectorAll("[data-open]").forEach((btn) => btn.addEventListener("click", () => {
      detailShotId = btn.dataset.open;
      renderDetail();
    }));
  }

  function renderRoute() {
    const el = $("screen-route");
    const p = project();
    if (!p) { el.innerHTML = `<div class="empty">Import a list to plan the walk.</div>`; return; }
    const plan = E.planRoute(p, state.routeStart);
    if (!plan.stops.length) { el.innerHTML = `<div class="empty">Every shot is checked off.</div>`; return; }

    const mapped = plan.stops.filter((s) => s.key !== E.UNMAPPED);
    const lats = mapped.map((s) => s.location.lat);
    const lons = mapped.map((s) => s.location.lon);
    const minLat = Math.min(...lats, 60.178);
    const maxLat = Math.max(...lats, 60.186);
    const minLon = Math.min(...lons, 24.918);
    const maxLon = Math.max(...lons, 24.932);

    const pin = (stop) => {
      const x = ((stop.location.lon - minLon) / (maxLon - minLon || 1)) * 100;
      const y = (1 - (stop.location.lat - minLat) / (maxLat - minLat || 1)) * 100;
      return `<div class="pin" style="left:${x}%;top:${y}%">${stop.order}</div>`;
    };
    const line = mapped.map((s) => {
      const x = ((s.location.lon - minLon) / (maxLon - minLon || 1)) * 100;
      const y = (1 - (s.location.lat - minLat) / (maxLat - minLat || 1)) * 100;
      return `${x},${y}`;
    }).join(" ");

    let html = `<div class="map"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${line}" fill="none" stroke="#f0a15a" stroke-width="1.2" stroke-dasharray="3 2"/></svg>${mapped.map(pin).join("")}</div>`;
    html += `<div class="stat"><strong>${E.formatDuration(plan.totalMinutes)}</strong> total · ${plan.walkTotal}m walk · ${plan.shootTotal}m shoot<br>Finish around ${E.formatClock(plan.endTime)}</div>`;
    html += `<label>Start time</label><input type="datetime-local" id="route-start" value="${escapeAttr(state.routeStart)}" />`;
    html += `<label>Start location</label><select id="route-start-loc">${E.assignableLocations().map((l) => `<option value="${l.key}" ${p.routeStartLocationKey === l.key ? "selected" : ""}>${l.name}</option>`).join("")}</select>`;
    html += `<p class="sub">Walk times are straight-line estimates at ~5 km/h. Wide shots first at each stop.</p>`;

    for (const stop of plan.stops) {
      html += `<div class="stop"><h3>${stop.order}. ${escapeHtml(stop.location.name)}</h3>
        <div class="sub">${stop.walkMinutes ? `+${stop.walkMinutes}m walk · ` : ""}${stop.shootMinutes}m shoot · arrive ${E.formatClock(stop.arrival)}</div>
        <div class="stop-actions">${stop.key !== E.UNMAPPED ? `<a href="${E.mapsUrl(stop.location)}" target="_blank" rel="noopener">Navigate</a>` : `<span class="mini">Assign locations</span>`}</div>
        ${stop.shots.map((s) => `<div class="sub">${s.isCompleted ? "☑" : "☐"} ${escapeHtml(s.title)}${s.shotSize !== "—" ? ` · ${s.shotSize}` : ""}</div>`).join("")}
      </div>`;
    }
    el.innerHTML = html;
    $("route-start").addEventListener("change", (e) => { state.routeStart = e.target.value; save(); renderRoute(); });
    $("route-start-loc").addEventListener("change", (e) => { p.routeStartLocationKey = e.target.value; save(); renderRoute(); });
  }

  function renderImport() {
    const el = $("screen-import");
    el.innerHTML = `
      <label>Project title (optional)</label>
      <input class="field" id="import-title" placeholder="HIFK-FILMI – B-ROLL Töölö" />
      <label>Paste shot list</label>
      <textarea id="import-text" placeholder="Paste categories in CAPS and shots with ☐ or [ ]"></textarea>
      <button class="btn secondary" id="load-sample">Load HIFK Töölö sample</button>
      <button class="btn secondary" id="preview-parse">Preview parse</button>
      <button class="btn" id="create-list">Create shot list</button>
      <div id="import-preview" class="sub"></div>
    `;
    $("load-sample").addEventListener("click", () => {
      $("import-text").value = E.SAMPLE_LIST;
      $("import-title").value = "HIFK-FILMI – B-ROLL Töölö";
    });
    $("preview-parse").addEventListener("click", () => {
      const parsed = E.parseShotList($("import-text").value, $("import-title").value || null);
      $("import-preview").textContent = `${parsed.categories.length} categories · ${parsed.shots.length} shots · ${parsed.title}`;
    });
    $("create-list").addEventListener("click", () => {
      const text = $("import-text").value.trim();
      if (!text) return;
      const parsed = E.parseShotList(text, $("import-title").value || null);
      state.projects.unshift(parsed);
      state.selectedId = parsed.id;
      expanded = new Set();
      save();
      setTab("shots");
    });
  }

  function renderGear() {
    const el = $("screen-gear");
    const g = state.gear;
    const lenses = E.lensesFor(g.camera);
    el.innerHTML = `
      <label>Camera</label>
      <select id="gear-camera">${E.CAMERAS.map((c) => `<option value="${c.id}" ${g.camera === c.id ? "selected" : ""}>${c.name}</option>`).join("")}</select>
      <label><input type="checkbox" id="gear-auto" ${g.useAutoLens ? "checked" : ""} /> Auto-select lens for shot type</label>
      ${g.useAutoLens ? "" : `<label>Lens</label><select id="gear-lens">${lenses.map((l) => `<option value="${l.id}" ${g.lens === l.id ? "selected" : ""}>${l.name}</option>`).join("")}</select>`}
      <label>Frame rate</label>
      <select id="gear-fps">${E.FRAME_RATES.map((f) => `<option value="${f}" ${g.frameRate === f ? "selected" : ""}>${f} fps</option>`).join("")}</select>
      <label>Aspect ratio</label>
      <select id="gear-aspect">${E.ASPECTS.map((a) => `<option value="${a.id}" ${g.aspectRatio === a.id ? "selected" : ""}>${a.id}</option>`).join("")}</select>
      <label>Time of day</label>
      <select id="gear-time">${E.TIMES.map((t) => `<option value="${t.id}" ${g.timeOfDay === t.id ? "selected" : ""}>${t.name}</option>`).join("")}</select>
      <label>Weather</label>
      <select id="gear-weather">${E.WEATHERS.map((w) => `<option value="${w.id}" ${g.weather === w.id ? "selected" : ""}>${w.name}</option>`).join("")}</select>
      <p class="sub">Defaults apply to new framing suggestions. Open a shot to override.</p>
      <label>Projects</label>
      ${state.projects.map((p) => `<button class="btn secondary" data-project="${p.id}">${p.id === state.selectedId ? "✓ " : ""}${escapeHtml(p.title)} · ${p.shots.filter((s) => s.isCompleted).length}/${p.shots.length}</button>`).join("")}
      <button class="btn ghost" id="reset-sample">Reload HIFK sample</button>
    `;
    const bind = (id, fn) => $(id)?.addEventListener("change", fn);
    bind("gear-camera", (e) => {
      state.gear.camera = e.target.value;
      const available = E.lensesFor(state.gear.camera);
      if (!available.some((l) => l.id === state.gear.lens)) state.gear.lens = available[0].id;
      save(); renderGear();
    });
    $("gear-auto").addEventListener("change", (e) => { state.gear.useAutoLens = e.target.checked; save(); renderGear(); });
    bind("gear-lens", (e) => { state.gear.lens = e.target.value; save(); });
    bind("gear-fps", (e) => { state.gear.frameRate = Number(e.target.value); save(); });
    bind("gear-aspect", (e) => { state.gear.aspectRatio = e.target.value; save(); });
    bind("gear-time", (e) => { state.gear.timeOfDay = e.target.value; save(); });
    bind("gear-weather", (e) => { state.gear.weather = e.target.value; save(); });
    el.querySelectorAll("[data-project]").forEach((btn) => btn.addEventListener("click", () => {
      state.selectedId = btn.dataset.project;
      expanded = new Set();
      save();
      setTab("shots");
    }));
    $("reset-sample").addEventListener("click", () => {
      const parsed = E.parseShotList(E.SAMPLE_LIST, "HIFK-FILMI – B-ROLL Töölö");
      state.projects.unshift(parsed);
      state.selectedId = parsed.id;
      save();
      setTab("shots");
    });
  }

  function renderDetail() {
    const overlay = $("overlay");
    const p = project();
    const shot = p && p.shots.find((s) => s.id === detailShotId);
    if (!shot) { overlay.classList.add("hidden"); overlay.innerHTML = ""; return; }
    const category = p.categories.find((c) => c.id === shot.categoryId);
    const settings = shot.framingSettings || { ...state.gear };
    if (category && category.name.toUpperCase().includes("DRONE") && !shot.framingSettings) {
      settings.camera = "drone";
      settings.lens = "drone";
    }
    const suggestion = E.suggestFraming(shot, settings);
    const lenses = E.lensesFor(settings.camera);
    const aspect = E.ASPECTS.find((a) => a.id === settings.aspectRatio) || E.ASPECTS[0];
    const subjectPos = {
      center: [50, 50], ruleOfThirdsLeft: [33, 66], foregroundLeft: [24, 76], leadingLines: [50, 60],
    }[suggestion.subject] || [33, 66];

    overlay.classList.remove("hidden");
    overlay.innerHTML = `
      <header><strong>Shot detail</strong><button class="btn secondary" id="close-detail" style="width:auto;margin:0;padding:8px 12px">Close</button></header>
      <label>Title</label><input class="field" id="d-title" value="${escapeAttr(shot.title)}" />
      <label>Shot size</label><select id="d-size">${E.SHOT_SIZES.map((s) => `<option value="${s.id}" ${shot.shotSize === s.id ? "selected" : ""}>${s.name}</option>`).join("")}</select>
      <label>Angle</label><select id="d-angle">${E.ANGLES.map((a) => `<option value="${a}" ${shot.cameraAngle === a ? "selected" : ""}>${a}</option>`).join("")}</select>
      <label>Location</label><select id="d-loc">
        <option value="${E.UNMAPPED}" ${shot.locationKey === E.UNMAPPED ? "selected" : ""}>Needs location</option>
        ${E.assignableLocations().map((l) => `<option value="${l.key}" ${shot.locationKey === l.key ? "selected" : ""}>${l.name}</option>`).join("")}
      </select>
      <label>Camera</label><select id="d-camera">${E.CAMERAS.map((c) => `<option value="${c.id}" ${settings.camera === c.id ? "selected" : ""}>${c.name}</option>`).join("")}</select>
      <label><input type="checkbox" id="d-auto" ${settings.useAutoLens ? "checked" : ""} /> Auto-select lens</label>
      ${settings.useAutoLens ? "" : `<label>Lens</label><select id="d-lens">${lenses.map((l) => `<option value="${l.id}" ${settings.lens === l.id ? "selected" : ""}>${l.name}</option>`).join("")}</select>`}
      <label>Time of day</label><select id="d-time">${E.TIMES.map((t) => `<option value="${t.id}" ${settings.timeOfDay === t.id ? "selected" : ""}>${t.name}</option>`).join("")}</select>
      <label>Weather</label><select id="d-weather">${E.WEATHERS.map((w) => `<option value="${w.id}" ${settings.weather === w.id ? "selected" : ""}>${w.name}</option>`).join("")}</select>
      <div class="diagram" style="aspect-ratio:${aspect.w}/${aspect.h}">
        <div class="grid-line" style="left:33%;top:0;width:1px;height:100%"></div>
        <div class="grid-line" style="left:66%;top:0;width:1px;height:100%"></div>
        <div class="grid-line" style="top:33%;left:0;height:1px;width:100%"></div>
        <div class="grid-line" style="top:66%;left:0;height:1px;width:100%"></div>
        <div class="subject" style="left:${subjectPos[0]}%;top:${subjectPos[1]}%"></div>
      </div>
      <div class="kv"><span>Lens</span><span>${suggestion.lens.name}</span></div>
      <div class="kv"><span>Focal length</span><span>${suggestion.effectiveFL}</span></div>
      <div class="kv"><span>Aperture</span><span>${suggestion.aperture}</span></div>
      <div class="kv"><span>Shutter</span><span>${suggestion.shutter}</span></div>
      <div class="kv"><span>ISO</span><span>${suggestion.iso}</span></div>
      ${suggestion.nd ? `<div class="kv"><span>ND</span><span>${suggestion.nd}</span></div>` : ""}
      <ul class="notes">${suggestion.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}</ul>
      <p class="sub">${escapeHtml(suggestion.movement)}</p>
      <p class="sub">${escapeHtml(suggestion.lighting)}</p>
      <label>Notes</label>
      <textarea id="d-notes">${escapeHtml(shot.notes)}</textarea>
    `;

    $("close-detail").addEventListener("click", () => { detailShotId = null; renderDetail(); render(); });
    const persistShot = () => { save(); renderDetail(); };
    $("d-title").addEventListener("change", (e) => { shot.title = e.target.value; persistShot(); });
    $("d-size").addEventListener("change", (e) => { shot.shotSize = e.target.value; persistShot(); });
    $("d-angle").addEventListener("change", (e) => { shot.cameraAngle = e.target.value; persistShot(); });
    $("d-loc").addEventListener("change", (e) => { shot.locationKey = e.target.value; persistShot(); });
    $("d-notes").addEventListener("change", (e) => { shot.notes = e.target.value; save(); });

    const updateSettings = (patch) => {
      shot.framingSettings = { ...(shot.framingSettings || { ...state.gear, ...settings }), ...patch };
      persistShot();
    };
    $("d-camera").addEventListener("change", (e) => {
      const camera = e.target.value;
      const available = E.lensesFor(camera);
      updateSettings({ camera, lens: available[0].id });
    });
    $("d-auto").addEventListener("change", (e) => updateSettings({ useAutoLens: e.target.checked }));
    $("d-lens")?.addEventListener("change", (e) => updateSettings({ lens: e.target.value }));
    $("d-time").addEventListener("change", (e) => updateSettings({ timeOfDay: e.target.value }));
    $("d-weather").addEventListener("change", (e) => updateSettings({ weather: e.target.value }));
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function escapeAttr(value) { return escapeHtml(value); }

  document.querySelectorAll(".tab").forEach((btn) => btn.addEventListener("click", () => setTab(btn.dataset.tab)));
  render();
})();
