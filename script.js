"use strict";

const STORAGE_KEY = "setready-songs-v1";
const labels = { needs: "Needs work", practicing: "Practicing", ready: "Ready" };
const rank = { needs: 0, practicing: 1, ready: 2 };

// Allocate time by readiness, preserving original order when priorities tie.
function buildPlan(songs, budget) {
  if (!Number.isInteger(budget) || budget < 1 || budget > 360) {
    throw new RangeError("Session must be 1–360 whole minutes.");
  }
  const ordered = songs.map((song, index) => ({ ...song, index }))
    .sort((a, b) => rank[a.readiness] - rank[b.readiness] || a.index - b.index);
  let used = 0;
  const slots = [];
  const unallocated = [];
  for (const song of ordered) {
    const minutes = Math.min(song.minutes, budget - used);
    if (minutes > 0) {
      slots.push({ title: song.title, readiness: song.readiness, start: used, end: used + minutes, minutes });
      used += minutes;
    }
    if (minutes < song.minutes) unallocated.push({ title: song.title, minutes: song.minutes - minutes });
  }
  return { slots, unallocated, used, spare: budget - used };
}

// The data check protects the UI against invalid or corrupted local storage.
function validSong(song) {
  return song && typeof song.id === "string" && typeof song.title === "string" &&
    song.title.trim().length > 0 && song.title.length <= 80 &&
    Object.hasOwn(labels, song.readiness) && Number.isInteger(song.minutes) &&
    song.minutes >= 1 && song.minutes <= 180;
}

function boot() {
  const byId = id => document.getElementById(id);
  const el = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  const status = key => el("span", `status ${key}`, labels[key]);
  const initial = [
    { id: "demo-1", title: "Midnight Drive", readiness: "needs", minutes: 25 },
    { id: "demo-2", title: "Paper Moon", readiness: "practicing", minutes: 20 },
    { id: "demo-3", title: "Last Train Home", readiness: "ready", minutes: 10 }
  ];
  let songs = initial.map(song => ({ ...song }));
  let editingId = null;
  let lastBudget = null;
  const storageMessage = byId("storage-message");

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) {
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) throw new Error("Invalid setlist");
      songs = parsed.filter(validSong);
      if (songs.length !== parsed.length) storageMessage.textContent = "Invalid saved entries were skipped.";
    }
  } catch {
    storageMessage.textContent = "Saved data could not be loaded. Sample songs are shown.";
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(songs));
      storageMessage.textContent = "Your setlist is saved in this browser.";
    } catch {
      storageMessage.textContent = "Browser storage is unavailable. Changes may be lost after refresh.";
    }
  }

  function clearForm() {
    editingId = null;
    byId("song-form").reset();
    byId("song-title").setCustomValidity("");
    byId("form-heading").textContent = "Add a song";
    byId("save-song").textContent = "Add song";
    byId("cancel-edit").hidden = true;
  }

  function editSong(id) {
    const song = songs.find(item => item.id === id);
    if (!song) return;
    editingId = id;
    byId("song-title").value = song.title;
    byId("song-minutes").value = String(song.minutes);
    byId("song-readiness").value = song.readiness;
    byId("form-heading").textContent = "Edit song";
    byId("save-song").textContent = "Save changes";
    byId("cancel-edit").hidden = false;
    byId("song-message").textContent = "";
    byId("song-title").focus();
  }

  function removeSong(id) {
    const song = songs.find(item => item.id === id);
    if (!song) return;
    songs = songs.filter(item => item.id !== id);
    if (editingId === id) clearForm();
    byId("song-message").textContent = `Removed "${song.title}".`;
    update();
  }

  function renderStats() {
    const ready = songs.filter(song => song.readiness === "ready").length;
    byId("song-count").textContent = songs.length;
    byId("ready-count").textContent = ready;
    byId("ready-caption").textContent = songs.length ? `${Math.round(ready / songs.length * 100)}% of your setlist` : "No songs yet";
    byId("total-minutes").textContent = songs.reduce((total, song) => total + song.minutes, 0);
  }

  function renderList() {
    const filter = byId("readiness-filter").value;
    const visible = songs.filter(song => filter === "all" || song.readiness === filter);
    const list = byId("song-list");
    list.replaceChildren();
    byId("visible-count").textContent = visible.length;
    if (!visible.length) {
      list.append(el("div", "empty", songs.length ? "No songs with this readiness level." : "Your setlist is empty. Add a song to begin."));
      return;
    }
    visible.forEach(song => {
      const row = el("div", "song-row");
      const info = el("div");
      info.append(el("div", "song-name", song.title));
      const detail = el("div", "song-detail");
      detail.append(status(song.readiness), el("span", "", `${song.minutes} min`));
      info.append(detail);
      const edit = el("button", "secondary", "Edit");
      edit.type = "button";
      edit.setAttribute("aria-label", `Edit ${song.title}`);
      edit.addEventListener("click", () => editSong(song.id));
      const remove = el("button", "delete", "Remove");
      remove.type = "button";
      remove.setAttribute("aria-label", `Remove ${song.title}`);
      remove.addEventListener("click", () => removeSong(song.id));
      row.append(info, edit, remove);
      list.append(row);
    });
  }

  const clock = minutes => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;

  function renderPlan(budget) {
    const schedule = byId("schedule");
    schedule.replaceChildren();
    byId("schedule-time").textContent = `${budget} min`;
    if (!songs.length) {
      schedule.append(el("div", "empty", "Add at least one song to generate your rehearsal plan."));
      return;
    }
    const result = buildPlan(songs, budget);
    const summary = el("div", "schedule-summary");
    summary.append(el("span", "", `${result.used} min scheduled`), el("span", "", `${result.spare} min spare`));
    schedule.append(summary);
    const timeline = el("ol", "timeline");
    result.slots.forEach(slot => {
      const row = el("li");
      row.append(el("time", "", `${clock(slot.start)} – ${clock(slot.end)}`));
      const description = el("div");
      description.append(el("div", "song-name", slot.title), status(slot.readiness));
      row.append(description, el("span", "minutes", `${slot.minutes} min`));
      timeline.append(row);
    });
    schedule.append(timeline);
    if (result.unallocated.length) {
      const warning = el("div", "unallocated");
      warning.append(el("strong", "", "Practice time not allocated"));
      const list = el("ul");
      result.unallocated.forEach(song => list.append(el("li", "", `${song.title}: ${song.minutes} min remaining`)));
      warning.append(list);
      schedule.append(warning);
    }
  }

  function update() {
    persist();
    renderStats();
    renderList();
    if (lastBudget !== null) renderPlan(lastBudget);
  }

  byId("song-title").addEventListener("input", event => event.target.setCustomValidity(""));
  byId("song-form").addEventListener("submit", event => {
    event.preventDefault();
    const title = byId("song-title").value.trim();
    const readiness = byId("song-readiness").value;
    const minutes = byId("song-minutes").valueAsNumber;
    if (!title) {
      byId("song-title").setCustomValidity("Please enter a song title.");
      byId("song-title").reportValidity();
      return;
    }
    const item = {
      id: editingId || (globalThis.crypto?.randomUUID?.() || `song-${Date.now()}-${Math.random()}`),
      title, readiness, minutes
    };
    if (!validSong(item)) {
      byId("song-message").textContent = "Enter a valid song and 1–180 whole minutes.";
      return;
    }
    if (editingId) songs = songs.map(song => song.id === editingId ? item : song);
    else songs.push(item);
    byId("song-message").textContent = editingId ? `Updated "${title}".` : `Added "${title}".`;
    clearForm();
    update();
  });
  byId("cancel-edit").addEventListener("click", () => {
    clearForm();
    byId("song-title").setCustomValidity("");
    byId("song-message").textContent = "";
  });
  byId("readiness-filter").addEventListener("change", renderList);
  byId("plan-form").addEventListener("submit", event => {
    event.preventDefault();
    const budget = byId("session-minutes").valueAsNumber;
    if (!Number.isInteger(budget) || budget < 1 || budget > 360) return;
    lastBudget = budget;
    renderPlan(budget);
  });
  renderStats();
  renderList();
}

if (typeof document !== "undefined") boot();
if (typeof module !== "undefined") module.exports = { buildPlan, validSong };
