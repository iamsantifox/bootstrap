(() => {
  const E = window.ShotlistEngine;
  const STORE_KEY = "shotlist.web.v2";
  const LEGACY_STORE_KEY = "shotlist.web.v1";
  const SAMPLE_TITLE = "HIFK-FILMI – B-ROLL Töölö";

  const state = loadState();
  let tab = "shots";
  let search = "";
  let incompleteOnly = false;
  let groupBy = "category";
  let expanded = new Set();
  let detailShotId = null;
  let undoShotId = null;
  let shootOpen = false;
  let briefOpen = false;

  function emptyState() {
    return {
      projects: [],
      selectedId: null,
      gear: { ...E.DEFAULT_GEAR },
      routeStart: E.localDateTimeValue(),
    };
  }

  function isUntouchedSample(project) {
    return Boolean(
      project
      && project.title === SAMPLE_TITLE
      && Array.isArray(project.shots)
      && project.shots.length
      && project.shots.every((shot) => !shot.isCompleted && !shot.notes && !shot.framingSettings)
      && !project.customRouteOrder
    );
  }

  function normalizeState(parsed) {
    if (!parsed || typeof parsed !== "object") return emptyState();
    if (!Array.isArray(parsed.projects)) parsed.projects = [];
    if (!parsed.gear) parsed.gear = { ...E.DEFAULT_GEAR };
    if (!parsed.routeStart || parsed.routeStart.endsWith("Z") || parsed.routeStart.length === 16 && parsed.routeStart.includes("T") === false) {
      parsed.routeStart = E.localDateTimeValue();
    }
    if (!parsed.selectedId || !parsed.projects.some((project) => project.id === parsed.selectedId)) {
      parsed.selectedId = parsed.projects[0]?.id || null;
    }
    return parsed;
  }

  function loadState() {
    try {
      const current = localStorage.getItem(STORE_KEY);
      if (current) return normalizeState(JSON.parse(current));
      const legacy = localStorage.getItem(LEGACY_STORE_KEY);
      if (legacy) {
        const parsed = normalizeState(JSON.parse(legacy));
        const onlyAutoSample = parsed.projects.length === 1 && isUntouchedSample(parsed.projects[0]);
        if (!onlyAutoSample && parsed.projects.length) {
          localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
          localStorage.removeItem(LEGACY_STORE_KEY);
          return parsed;
        }
        localStorage.removeItem(LEGACY_STORE_KEY);
      }
    } catch (_) {}
    return emptyState();
  }

  function save() {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
    localStorage.removeItem(LEGACY_STORE_KEY);
  }

  function project() {
    return state.projects.find((p) => p.id === state.selectedId) || state.projects[0];
  }

  function $(id) { return document.getElementById(id); }

  function setTab(next) {
    tab = next;
    shootOpen = false;
    detailShotId = null;
    document.querySelectorAll(".tab").forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tab));
    document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("active", el.id === `screen-${tab}`));
    render();
  }

  function haptic(ms = 12) {
    try { navigator.vibrate?.(ms); } catch (_) {}
  }

  function maybeWelcome() {
    const welcome = $("welcome");
    if (!welcome) return;
    if (localStorage.getItem("shotlist.welcomed") === "1") {
      welcome.classList.add("hidden");
      return;
    }
    welcome.classList.remove("hidden");
  }

  function dismissWelcome() {
    localStorage.setItem("shotlist.welcomed", "1");
    $("welcome")?.classList.add("hidden");
  }

  function render() {
    const p = project();
    $("app-kicker").textContent = tab === "route" ? "Walk" : tab === "import" ? "New list" : tab === "gear" ? "Kit" : "Call sheet";
    $("app-title").textContent = p ? p.title : "Shotlist";
    const done = p ? p.shots.filter((s) => s.isCompleted).length : 0;
    $("app-sub").textContent = p ? `${done} of ${p.shots.length} frames captured` : "Import a list to begin";
    renderShots();
    renderRoute();
    renderImport();
    renderGear();
    renderDetail();
    renderShoot();
  }

  function toggleShot(id) {
    const p = project();
    const shot = p.shots.find((s) => s.id === id);
    if (!shot) return;
    shot.isCompleted = !shot.isCompleted;
    undoShotId = shot.isCompleted ? shot.id : null;
    haptic(shot.isCompleted ? 16 : 8);
    save();
    render();
  }

  function categoryName(p, shot) {
    return p.categories.find((c) => c.id === shot.categoryId)?.name || "";
  }

  function renderShots() {
    const el = $("screen-shots");
    const p = project();
    if (!p) {
      el.innerHTML = `<div class="empty">No shot list yet.<br><br><button class="btn" id="go-import">Import a list</button></div>`;
      $("go-import")?.addEventListener("click", () => setTab("import"));
      return;
    }
    if (!expanded.size) {
      p.categories.forEach((c) => expanded.add(c.id));
      E.assignableLocations().forEach((l) => expanded.add(l.key));
      expanded.add(E.UNMAPPED);
    }

    const done = p.shots.filter((s) => s.isCompleted).length;
    const remaining = p.shots.length - done;
    const unmapped = p.shots.filter((s) => !s.isCompleted && (!s.locationKey || s.locationKey === E.UNMAPPED)).length;
    const q = search.toLowerCase();
    const next = E.remainingInShootOrder(p, state.routeStart)[0];

    const pct = Math.round((done / Math.max(1, p.shots.length)) * 100);
    let html = "";
    html += `<div class="progress-card"><div class="ring" style="--p:${pct}%"><span>${pct}%</span></div><div class="progress-meta"><strong>${remaining} left</strong><span>${done} of ${p.shots.length} captured</span></div></div>`;
    if (p.brief) html += `<button class="brief ${briefOpen ? "" : "collapsed"}" id="toggle-brief">${escapeHtml(p.brief)}</button>`;
    if (unmapped) html += `<div class="banner">${unmapped} shots need a location. Open a shot to assign one.</div>`;
    if (next) {
      html += `<div class="now"><div class="sub">Next frame</div><h2>${escapeHtml(next.shot.title)}</h2><div class="sub">${escapeHtml(next.stop.location.name)} · ${next.shot.shotSize}</div>
        <div class="actions"><button class="btn primary" id="open-shoot">Enter shoot mode</button><button class="btn" id="open-next">Open shot</button></div></div>`;
    }
    html += `<div class="toolbar">
      <button class="btn secondary" id="group-toggle">${groupBy === "category" ? "By location" : "By category"}</button>
      <button class="btn secondary" id="toggle-incomplete">${incompleteOnly ? "Show all" : "Remaining"}</button>
      <button class="btn secondary wide" id="add-shot">Add shot</button>
      ${undoShotId ? `<button class="btn ghost wide" id="undo-check">Undo last check-off</button>` : ""}
    </div>`;
    html += `<input class="search" id="search" placeholder="Search shots" value="${escapeAttr(search)}" />`;

    if (groupBy === "location") html += locationGroups(p, q);
    else html += categoryGroups(p, q);

    const searchPos = $("search") ? $("search").selectionStart : null;
    const hadFocus = document.activeElement && document.activeElement.id === "search";
    el.innerHTML = html;

    $("search").addEventListener("input", (e) => {
      search = e.target.value;
      const pos = e.target.selectionStart;
      renderShots();
      const input = $("search");
      input.focus();
      input.setSelectionRange(pos, pos);
    });
    if (hadFocus && $("search")) {
      $("search").focus();
      if (searchPos != null) $("search").setSelectionRange(searchPos, searchPos);
    }

    $("toggle-incomplete").addEventListener("click", () => { incompleteOnly = !incompleteOnly; renderShots(); });
    $("group-toggle").addEventListener("click", () => { groupBy = groupBy === "category" ? "location" : "category"; renderShots(); });
    $("add-shot").addEventListener("click", addShot);
    $("undo-check")?.addEventListener("click", () => { if (undoShotId) toggleShot(undoShotId); });
    $("open-next")?.addEventListener("click", () => { detailShotId = next.shot.id; renderDetail(); });
    $("open-shoot")?.addEventListener("click", () => { shootOpen = true; renderShoot(); });
    $("toggle-brief")?.addEventListener("click", () => { briefOpen = !briefOpen; renderShots(); });
    el.querySelectorAll("[data-group]").forEach((btn) => btn.addEventListener("click", () => {
      const id = btn.dataset.group;
      if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
      renderShots();
    }));
    bindShotClicks(el);
  }

  function categoryGroups(p, q) {
    let html = "";
    const cats = [...p.categories].sort((a, b) => a.sortOrder - b.sortOrder);
    for (const cat of cats) {
      let roots = p.shots.filter((s) => s.categoryId === cat.id && !s.parentShotId).sort((a, b) => a.sortOrder - b.sortOrder);
      if (incompleteOnly) roots = roots.filter((s) => !s.isCompleted || p.shots.some((v) => v.parentShotId === s.id && !v.isCompleted));
      if (q) roots = roots.filter((s) => s.title.toLowerCase().includes(q) || p.shots.some((v) => v.parentShotId === s.id && v.title.toLowerCase().includes(q)));
      if (!roots.length) continue;
      const shown = p.shots.filter((s) => s.categoryId === cat.id && (!q || s.title.toLowerCase().includes(q) || (s.parentShotId && p.shots.find((r) => r.id === s.parentShotId)?.title.toLowerCase().includes(q))));
      const pool = q || incompleteOnly ? shown : p.shots.filter((s) => s.categoryId === cat.id);
      html += `<button class="cat-head" data-group="${cat.id}"><span>${escapeHtml(cat.name)}</span><span>${pool.filter((s) => s.isCompleted).length}/${pool.length}</span></button>`;
      if (expanded.has(cat.id) || q) {
        for (const shot of roots) html += shotRow(p, shot);
      }
    }
    return html || `<div class="empty">No shots match this filter.</div>`;
  }

  function locationGroups(p, q) {
    let html = "";
    const keys = [...new Set(p.shots.map((s) => s.locationKey || E.UNMAPPED))];
    for (const key of keys) {
      let shots = p.shots.filter((s) => (s.locationKey || E.UNMAPPED) === key && !s.parentShotId);
      if (incompleteOnly) shots = shots.filter((s) => !s.isCompleted || p.shots.some((v) => v.parentShotId === s.id && !v.isCompleted));
      if (q) shots = shots.filter((s) => s.title.toLowerCase().includes(q) || p.shots.some((v) => v.parentShotId === s.id && v.title.toLowerCase().includes(q)));
      if (!shots.length) continue;
      const loc = E.lookupLocation(key);
      const all = p.shots.filter((s) => (s.locationKey || E.UNMAPPED) === key);
      html += `<button class="cat-head" data-group="${key}"><span>${escapeHtml(loc.name)}</span><span>${all.filter((s) => s.isCompleted).length}/${all.length}</span></button>`;
      if (expanded.has(key) || q) {
        for (const shot of shots.sort((a, b) => a.sortOrder - b.sortOrder)) html += shotRow(p, shot);
      }
    }
    return html || `<div class="empty">No shots match this filter.</div>`;
  }

  function shotRow(p, shot) {
    const variants = p.shots.filter((s) => s.parentShotId === shot.id).sort((a, b) => a.sortOrder - b.sortOrder);
    return `<div class="row">${shotBlock(p, shot, false)}${variants.map((v) => shotBlock(p, v, true)).join("")}</div>`;
  }

  function shotBlock(p, shot, variant) {
    const loc = E.lookupLocation(shot.locationKey);
    return `<div class="${variant ? "variant" : "shot"}">
      <button class="check ${shot.isCompleted ? "on" : ""}" data-toggle="${shot.id}" aria-label="Toggle shot"></button>
      <button class="linkish shot-body" data-open="${shot.id}">
        <div class="shot-title ${shot.isCompleted ? "done" : ""}">${variant ? "↳ " : ""}${escapeHtml(shot.title)}</div>
        <div class="meta">${shot.shotSize !== "—" ? `<span class="chip">${shot.shotSize}</span>` : ""}${shot.cameraAngle !== "—" && !variant ? `<span class="chip">${shot.cameraAngle}</span>` : ""}${E.isTimeSensitive(shot) ? `<span class="chip warn">Wait / time</span>` : ""}</div>
        <div class="sub">${loc && loc.key !== E.UNMAPPED ? loc.name : "Needs location"} · ${escapeHtml(categoryName(p, shot))}</div>
        ${shot.notes ? `<div class="sub">${escapeHtml(shot.notes)}</div>` : ""}
      </button>
    </div>`;
  }

  function bindShotClicks(root) {
    root.querySelectorAll("[data-toggle]").forEach((btn) => btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleShot(btn.dataset.toggle);
    }));
    root.querySelectorAll("[data-open]").forEach((btn) => btn.addEventListener("click", () => {
      detailShotId = btn.dataset.open;
      renderDetail();
    }));
  }

  function addShot() {
    const p = project();
    const title = prompt("Shot title");
    if (!title || !title.trim()) return;
    const cat = p.categories[0] || { id: crypto.randomUUID(), name: "ADDED", sortOrder: 99 };
    if (!p.categories.length) p.categories.push(cat);
    p.shots.push({
      id: crypto.randomUUID(),
      title: title.trim(),
      isCompleted: false,
      notes: "",
      categoryId: cat.id,
      parentShotId: null,
      locationKey: E.UNMAPPED,
      shotSize: "—",
      cameraAngle: "—",
      sortOrder: p.shots.length,
      framingSettings: null,
    });
    save();
    render();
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
    const current = plan.stops[0];
    const nextShot = current.shots[0];

    const pin = (stop) => {
      const x = ((stop.location.lon - minLon) / (maxLon - minLon || 1)) * 100;
      const y = (1 - (stop.location.lat - minLat) / (maxLat - minLat || 1)) * 100;
      return `<div class="pin ${stop.order === 1 ? "now" : ""}" style="left:${x}%;top:${y}%">${stop.order}</div>`;
    };
    const line = mapped.map((s) => {
      const x = ((s.location.lon - minLon) / (maxLon - minLon || 1)) * 100;
      const y = (1 - (s.location.lat - minLat) / (maxLat - minLat || 1)) * 100;
      return `${x},${y}`;
    }).join(" ");

    let html = `<div class="now">
      <div class="sub">Now shooting</div>
      <h2>${escapeHtml(current.location.name)}</h2>
      <div class="sub">${current.shots.length} shots left · ${current.shootMinutes}m · arrive ${E.formatClock(current.arrival)}</div>
      ${nextShot ? `<div class="sub">Next: ${escapeHtml(nextShot.title)}</div>` : ""}
      <div class="actions">
        ${current.key !== E.UNMAPPED ? `<a class="btn primary" href="${E.mapsUrl(current.location)}" target="_blank" rel="noopener">Navigate</a>` : ""}
        ${nextShot ? `<button class="btn" id="route-open-next">Open shot</button>` : ""}
        <button class="btn" id="check-stop">Check stop done</button>
      </div>
    </div>`;
    html += `<div class="map"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="${line}" fill="none" stroke="#f0a15a" stroke-width="1.2" stroke-dasharray="3 2"/></svg>${mapped.map(pin).join("")}</div>`;
    html += `<div class="stat"><strong>${E.formatDuration(plan.totalMinutes)}</strong> total · ${plan.walkTotal}m walk · ${plan.shootTotal}m shoot<br>Finish around ${E.formatClock(plan.endTime)}</div>`;
    html += `<div class="toolbar"><button class="btn secondary" id="share-remaining">Share remaining</button><button class="btn secondary" id="reset-order">Reset walk order</button></div>`;
    html += `<label>Start time</label><input type="datetime-local" id="route-start" value="${escapeAttr(state.routeStart)}" />`;
    html += `<label>Start location</label><select id="route-start-loc">${E.assignableLocations().map((l) => `<option value="${l.key}" ${p.routeStartLocationKey === l.key ? "selected" : ""}>${l.name}</option>`).join("")}</select>`;
    html += `<p class="sub">Walk times are straight-line estimates at ~5 km/h. Wide shots first at each stop. Reorder if the light or a tram changes the plan.</p>`;

    plan.stops.forEach((stop, index) => {
      html += `<div class="stop ${index === 0 ? "current" : ""}"><h3>${stop.order}. ${escapeHtml(stop.location.name)}</h3>
        <div class="sub">${stop.walkMinutes ? `+${stop.walkMinutes}m walk · ` : ""}${stop.shootMinutes}m shoot · arrive ${E.formatClock(stop.arrival)}</div>
        <div class="stop-actions">
          ${stop.key !== E.UNMAPPED ? `<a href="${E.mapsUrl(stop.location)}" target="_blank" rel="noopener">Navigate</a>` : `<span class="mini">Assign locations</span>`}
          <button class="icon-btn" data-move="${stop.key}" data-dir="-1" ${index === 0 ? "disabled" : ""}>Up</button>
          <button class="icon-btn" data-move="${stop.key}" data-dir="1" ${index === plan.stops.length - 1 ? "disabled" : ""}>Down</button>
        </div>
        ${stop.shots.map((s) => `<div class="shotline">
          <button class="check ${s.isCompleted ? "on" : ""}" data-toggle="${s.id}" aria-label="Toggle shot"></button>
          <button class="linkish title" data-open="${s.id}">${escapeHtml(s.title)}${s.shotSize !== "—" ? ` · ${s.shotSize}` : ""}${E.isTimeSensitive(s) ? " · wait" : ""}</button>
        </div>`).join("")}
      </div>`;
    });
    el.innerHTML = html;
    $("route-start").addEventListener("change", (e) => { state.routeStart = e.target.value; save(); renderRoute(); });
    $("route-start-loc").addEventListener("change", (e) => { p.routeStartLocationKey = e.target.value; save(); renderRoute(); });
    $("route-open-next")?.addEventListener("click", () => { detailShotId = nextShot.id; renderDetail(); });
    $("check-stop").addEventListener("click", () => {
      current.shots.forEach((s) => { s.isCompleted = true; });
      undoShotId = null;
      save();
      render();
    });
    $("reset-order").addEventListener("click", () => { p.customRouteOrder = null; save(); renderRoute(); });
    $("share-remaining").addEventListener("click", shareRemaining);
    el.querySelectorAll("[data-move]").forEach((btn) => btn.addEventListener("click", () => moveStop(btn.dataset.move, Number(btn.dataset.dir))));
    bindShotClicks(el);
  }

  function moveStop(key, dir) {
    const p = project();
    const plan = E.planRoute(p, state.routeStart);
    const keys = plan.stops.map((s) => s.key);
    const index = keys.indexOf(key);
    const next = index + dir;
    if (index < 0 || next < 0 || next >= keys.length) return;
    [keys[index], keys[next]] = [keys[next], keys[index]];
    p.customRouteOrder = keys;
    save();
    renderRoute();
  }

  async function shareRemaining() {
    const p = project();
    const text = E.remainingShareText(p, state.routeStart);
    try {
      if (navigator.share) await navigator.share({ title: p.title, text });
      else {
        await navigator.clipboard.writeText(text);
        alert("Remaining shot list copied.");
      }
    } catch (_) {}
  }

  function renderImport() {
    const el = $("screen-import");
    el.innerHTML = `
      <label>Project title (optional)</label>
      <input class="field" id="import-title" placeholder="Project title" />
      <label>Paste shot list</label>
      <textarea id="import-text" placeholder="Paste categories in CAPS and shots with ☐ or [ ]"></textarea>
      <button class="btn secondary" id="paste-clip">Paste from clipboard</button>
      <button class="btn secondary" id="load-sample">Fill with sample list</button>
      <button class="btn secondary" id="preview-parse">Preview parse</button>
      <button class="btn" id="create-list">Create shot list</button>
      <div id="import-preview" class="sub"></div>
    `;
    $("paste-clip").addEventListener("click", async () => {
      try {
        $("import-text").value = await navigator.clipboard.readText();
      } catch (_) {
        $("import-preview").textContent = "Clipboard access was blocked. Paste into the box instead.";
      }
    });
    $("load-sample").addEventListener("click", () => {
      $("import-text").value = E.SAMPLE_LIST;
      $("import-title").value = SAMPLE_TITLE;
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
      ${state.projects.length ? state.projects.map((p) => `<button class="btn secondary" data-project="${p.id}">${p.id === state.selectedId ? "✓ " : ""}${escapeHtml(p.title)} · ${p.shots.filter((s) => s.isCompleted).length}/${p.shots.length}</button>`).join("") : `<p class="sub">No shot list yet. Create one on the Import tab.</p>`}
      ${state.projects.length ? `<button class="btn danger" id="delete-project">Delete current project</button>` : ""}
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
    $("delete-project")?.addEventListener("click", () => {
      if (!confirm("Delete this project?")) return;
      state.projects = state.projects.filter((p) => p.id !== state.selectedId);
      state.selectedId = state.projects[0]?.id || null;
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
    const order = E.remainingInShootOrder(p, state.routeStart);
    const idx = order.findIndex((item) => item.shot.id === shot.id);
    const prev = idx > 0 ? order[idx - 1] : null;
    const next = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : order.find((item) => item.shot.id !== shot.id);

    overlay.classList.remove("hidden");
    overlay.innerHTML = `
      <header><strong>Shot detail</strong><button class="btn secondary" id="close-detail" style="width:auto;margin:0;padding:8px 12px">Close</button></header>
      <p class="eyebrow">${escapeHtml(category ? category.name : "Shot")}</p>
      <h2 style="font-family:var(--serif);font-size:26px;letter-spacing:-0.03em;margin:0 0 12px">${escapeHtml(shot.title)}</h2>
      <div class="detail-nav">
        <button class="btn" id="prev-shot" ${prev ? "" : "disabled"}>Previous</button>
        <button class="btn primary" id="done-next">${shot.isCompleted ? "Reopen" : "Done · next"}</button>
        <button class="btn" id="next-shot" ${next ? "" : "disabled"}>Next</button>
      </div>
      <div class="viewfinder">
        <div class="slate">${escapeHtml(shot.shotSize)} · ${escapeHtml(settings.aspectRatio)} · ${settings.frameRate} FPS</div>
        <div class="diagram" style="aspect-ratio:${aspect.w}/${aspect.h}">
          <div class="corner c1"></div><div class="corner c2"></div><div class="corner c3"></div><div class="corner c4"></div>
          <div class="grid-line" style="left:33%;top:0;width:1px;height:100%"></div>
          <div class="grid-line" style="left:66%;top:0;width:1px;height:100%"></div>
          <div class="grid-line" style="top:33%;left:0;height:1px;width:100%"></div>
          <div class="grid-line" style="top:66%;left:0;height:1px;width:100%"></div>
          <div class="subject" style="left:${subjectPos[0]}%;top:${subjectPos[1]}%"></div>
        </div>
      </div>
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
      <label>Frame rate</label><select id="d-fps">${E.FRAME_RATES.map((f) => `<option value="${f}" ${settings.frameRate === f ? "selected" : ""}>${f} fps</option>`).join("")}</select>
      <label>Aspect ratio</label><select id="d-aspect">${E.ASPECTS.map((a) => `<option value="${a.id}" ${settings.aspectRatio === a.id ? "selected" : ""}>${a.id}</option>`).join("")}</select>
      <label>Time of day</label><select id="d-time">${E.TIMES.map((t) => `<option value="${t.id}" ${settings.timeOfDay === t.id ? "selected" : ""}>${t.name}</option>`).join("")}</select>
      <label>Weather</label><select id="d-weather">${E.WEATHERS.map((w) => `<option value="${w.id}" ${settings.weather === w.id ? "selected" : ""}>${w.name}</option>`).join("")}</select>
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
    $("prev-shot")?.addEventListener("click", () => { if (prev) { detailShotId = prev.shot.id; renderDetail(); } });
    $("next-shot")?.addEventListener("click", () => { if (next) { detailShotId = next.shot.id; renderDetail(); } });
    $("done-next").addEventListener("click", () => {
      if (!shot.isCompleted) {
        shot.isCompleted = true;
        undoShotId = shot.id;
        save();
        const following = E.remainingInShootOrder(p, state.routeStart)[0];
        detailShotId = following ? following.shot.id : null;
      } else {
        shot.isCompleted = false;
        save();
      }
      render();
    });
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
    $("d-fps").addEventListener("change", (e) => updateSettings({ frameRate: Number(e.target.value) }));
    $("d-aspect").addEventListener("change", (e) => updateSettings({ aspectRatio: e.target.value }));
    $("d-time").addEventListener("change", (e) => updateSettings({ timeOfDay: e.target.value }));
    $("d-weather").addEventListener("change", (e) => updateSettings({ weather: e.target.value }));
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function escapeAttr(value) { return escapeHtml(value); }

  function renderShoot() {
    const el = $("shoot");
    const p = project();
    if (!el) return;
    if (!shootOpen || !p) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }
    const next = E.remainingInShootOrder(p, state.routeStart)[0];
    if (!next) {
      el.classList.remove("hidden");
      el.innerHTML = `<header><strong>Shoot mode</strong><button class="btn secondary" id="close-shoot" style="width:auto;margin:0;padding:8px 12px">Close</button></header>
        <div class="empty">That’s a wrap. Every shot is checked off.</div>`;
      $("close-shoot").addEventListener("click", () => { shootOpen = false; renderShoot(); });
      return;
    }
    const shot = next.shot;
    const category = p.categories.find((c) => c.id === shot.categoryId);
    const settings = shot.framingSettings || { ...state.gear };
    if (category && category.name.toUpperCase().includes("DRONE") && !shot.framingSettings) {
      settings.camera = "drone";
      settings.lens = "drone";
    }
    const suggestion = E.suggestFraming(shot, settings);
    const aspect = E.ASPECTS.find((a) => a.id === settings.aspectRatio) || E.ASPECTS[0];
    const subjectPos = {
      center: [50, 50], ruleOfThirdsLeft: [33, 66], foregroundLeft: [24, 76], leadingLines: [50, 60],
    }[suggestion.subject] || [33, 66];

    el.classList.remove("hidden");
    el.innerHTML = `
      <header>
        <div>
          <div class="kicker">Stop ${next.stop.order} · ${escapeHtml(next.stop.location.name)}</div>
          <strong>Shoot mode</strong>
        </div>
        <button class="btn secondary" id="close-shoot" style="width:auto;margin:0;padding:8px 12px">Close</button>
      </header>
      <h2>${escapeHtml(shot.title)}</h2>
      <p class="sub">${escapeHtml(shot.shotSize)} · ${escapeHtml(shot.cameraAngle)} · ${next.stop.shots.length} left at this stop</p>
      <div class="viewfinder">
        <div class="slate">${escapeHtml(suggestion.lens.name)} · ${suggestion.shutter} · ${suggestion.aperture}</div>
        <div class="diagram" style="aspect-ratio:${aspect.w}/${aspect.h}">
          <div class="corner c1"></div><div class="corner c2"></div><div class="corner c3"></div><div class="corner c4"></div>
          <div class="grid-line" style="left:33%;top:0;width:1px;height:100%"></div>
          <div class="grid-line" style="left:66%;top:0;width:1px;height:100%"></div>
          <div class="grid-line" style="top:33%;left:0;height:1px;width:100%"></div>
          <div class="grid-line" style="top:66%;left:0;height:1px;width:100%"></div>
          <div class="subject" style="left:${subjectPos[0]}%;top:${subjectPos[1]}%"></div>
        </div>
      </div>
      <div class="kv"><span>ISO</span><span>${suggestion.iso}</span></div>
      ${suggestion.nd ? `<div class="kv"><span>ND</span><span>${suggestion.nd}</span></div>` : ""}
      <p class="sub">${escapeHtml(suggestion.lighting)}</p>
      <div class="shoot-actions">
        ${next.stop.key !== E.UNMAPPED ? `<a class="btn" href="${E.mapsUrl(next.stop.location)}" target="_blank" rel="noopener">Navigate</a>` : ""}
        <button class="btn" id="shoot-detail">Details</button>
        <button class="btn primary" id="shoot-done">Done · next</button>
      </div>
    `;
    $("close-shoot").addEventListener("click", () => { shootOpen = false; renderShoot(); });
    $("shoot-detail").addEventListener("click", () => { detailShotId = shot.id; renderDetail(); });
    $("shoot-done").addEventListener("click", () => {
      shot.isCompleted = true;
      undoShotId = shot.id;
      haptic(18);
      save();
      render();
    });
  }

  document.querySelectorAll(".tab").forEach((btn) => btn.addEventListener("click", () => setTab(btn.dataset.tab)));
  $("welcome-start")?.addEventListener("click", () => { dismissWelcome(); setTab("import"); });
  $("welcome-import")?.addEventListener("click", () => { dismissWelcome(); setTab("shots"); });
  maybeWelcome();
  render();
})();
