/* ═══════════════════════════════════════════════════════════════════════════
   CLASH ROYALE COLLECTION CALCULATOR — FRONTEND SCRIPT
   ═══════════════════════════════════════════════════════════════════════════ */

"use strict";

// ─── State ───────────────────────────────────────────────────────────────────
let allCards = [];
let sortState = { col: null, dir: "asc" };

// ─── DOM Refs ────────────────────────────────────────────────────────────────
const tagInput = document.getElementById("tag-input");
const calculateBtn = document.getElementById("calculate-btn");
const errorBox = document.getElementById("error-box");
const errorMsg = document.getElementById("error-msg");
const loadingEl = document.getElementById("loading");
const resultsSection = document.getElementById("results-section");
const rarityFilter = document.getElementById("rarity-filter");
const evoFilter = document.getElementById("evo-filter");
const cardSearch = document.getElementById("card-search");
const cardTableBody = document.getElementById("card-table-body");
const noResults = document.getElementById("no-results");
const cardCountNote = document.getElementById("card-count-note");
const resetBtn = document.getElementById("reset-btn");

// ─── Helpers ──────────────────────────────────────────────────────────────────

function showError(msg) {
  errorMsg.textContent = msg;
  errorBox.classList.remove("hidden");
  errorBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function hideError() {
  errorBox.classList.add("hidden");
  errorMsg.textContent = "";
}

function setLoading(active) {
  if (active) {
    loadingEl.classList.remove("hidden");
    resultsSection.classList.add("hidden");
    calculateBtn.disabled = true;
    calculateBtn.querySelector(".btn-text").textContent = "Loading…";
  } else {
    loadingEl.classList.add("hidden");
    calculateBtn.disabled = false;
    calculateBtn.querySelector(".btn-text").textContent = "Calculate";
  }
}

function sanitizeTag(tag) {
  return tag.trim().replace(/^#/, "").toUpperCase();
}

// Determine human-readable evo label
function getEvoLabel(evoLevel) {
  if (!evoLevel || evoLevel === 0) return { text: "—", cls: "evo-none" };
  if (evoLevel === 1) return { text: "⚡ Evolution", cls: "evo-evo" };
  if (evoLevel === 2) return { text: "★ Hero", cls: "evo-hero" };
  if (evoLevel >= 3) return { text: "⚡★ Both", cls: "evo-both" };
  return { text: "—", cls: "evo-none" };
}

function getBonusClass(bonus) {
  if (bonus === 0) return "bonus-zero";
  if (bonus === 5) return "bonus-five";
  if (bonus >= 10) return "bonus-ten";
  return "";
}

// Animate a number counting up
function animateNumber(el, target, duration = 800) {
  const start = performance.now();
  const startVal = parseInt(el.textContent.replace(/\D/g, "")) || 0;

  function tick(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // Ease out cubic
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(startVal + (target - startVal) * eased);
    el.textContent = current.toLocaleString();
    if (progress < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// ─── Render ──────────────────────────────────────────────────────────────────

function renderPlayerBanner(player) {
  document.getElementById("player-name").textContent = player.name;
  document.getElementById("player-tag").textContent = player.tag;
  document.getElementById("player-trophies").textContent =
    player.trophies?.toLocaleString() ?? "—";

  const arenaEl = document.getElementById("player-arena");
  if (player.arena) {
    arenaEl.textContent = player.arena;
    arenaEl.style.display = "";
  } else {
    arenaEl.style.display = "none";
  }

  const clanEl = document.getElementById("player-clan");
  if (player.clan) {
    clanEl.textContent = "🛡 " + player.clan;
    clanEl.style.display = "";
  } else {
    clanEl.style.display = "none";
  }
}

function renderStats(stats) {
  animateNumber(document.getElementById("stat-total-cards"), stats.totalCards, 600);
  animateNumber(document.getElementById("stat-levels-sum"), stats.totalCardLevels, 700);
  animateNumber(document.getElementById("stat-evo-bonus"), stats.totalEvolutionBonus, 700);
  animateNumber(document.getElementById("stat-collection"), stats.collectionLevel, 900);

  document.getElementById("formula-display").textContent =
    `${stats.totalCardLevels.toLocaleString()} + ${stats.totalEvolutionBonus} = ${stats.collectionLevel.toLocaleString()}`;
}

function buildCardRow(card) {
  const tr = document.createElement("tr");
  const evo = getEvoLabel(card.evolutionLevel);

  // Icon cell
  const iconTd = document.createElement("td");
  iconTd.className = "td-icon";
  if (card.iconUrl) {
    const img = document.createElement("img");
    img.src = card.iconUrl;
    img.alt = card.name;
    img.loading = "lazy";
    iconTd.appendChild(img);
  } else {
    const ph = document.createElement("div");
    ph.className = "icon-placeholder";
    ph.textContent = "🃏";
    iconTd.appendChild(ph);
  }
  tr.appendChild(iconTd);

  // Name
  const nameTd = document.createElement("td");
  nameTd.className = "td-name";
  nameTd.textContent = card.name;
  tr.appendChild(nameTd);

  // Rarity
  const rarityTd = document.createElement("td");
  const rarityBadge = document.createElement("span");
  rarityBadge.className = `rarity-badge rarity-${card.rarity?.toLowerCase() || "common"}`;
  rarityBadge.textContent = card.rarity || "common";
  rarityTd.appendChild(rarityBadge);
  tr.appendChild(rarityTd);

  // Level
  const levelTd = document.createElement("td");
  levelTd.className = "td-level";
  levelTd.textContent = card.level;
  tr.appendChild(levelTd);

  // Evo/Hero
  const evoTd = document.createElement("td");
  const evoBadge = document.createElement("span");
  evoBadge.className = `evo-badge ${evo.cls}`;
  evoBadge.textContent = evo.text;
  evoTd.appendChild(evoBadge);
  tr.appendChild(evoTd);

  // Bonus
  const bonusTd = document.createElement("td");
  bonusTd.className = `td-bonus ${getBonusClass(card.evolutionBonus)}`;
  bonusTd.textContent = card.evolutionBonus > 0 ? `+${card.evolutionBonus}` : "—";
  tr.appendChild(bonusTd);

  return tr;
}

function applyFiltersAndRender() {
  const rarityVal = rarityFilter.value;
  const evoVal = evoFilter.value;
  const searchVal = cardSearch.value.trim().toLowerCase();

  let filtered = allCards.filter((card) => {
    // Rarity filter
    if (rarityVal !== "all" && card.rarity?.toLowerCase() !== rarityVal) return false;

    // Evo filter
    if (evoVal === "evo" && (!card.evolutionLevel || card.evolutionLevel === 0)) return false;
    if (evoVal === "none" && card.evolutionLevel && card.evolutionLevel > 0) return false;

    // Name search
    if (searchVal && !card.name.toLowerCase().includes(searchVal)) return false;

    return true;
  });

  // Sort
  if (sortState.col) {
    filtered.sort((a, b) => {
      let aVal = a[sortState.col];
      let bVal = b[sortState.col];
      if (typeof aVal === "string") aVal = aVal.toLowerCase();
      if (typeof bVal === "string") bVal = bVal.toLowerCase();
      if (aVal < bVal) return sortState.dir === "asc" ? -1 : 1;
      if (aVal > bVal) return sortState.dir === "asc" ? 1 : -1;
      return 0;
    });
  }

  // Render
  cardTableBody.innerHTML = "";
  if (filtered.length === 0) {
    noResults.classList.remove("hidden");
    cardCountNote.textContent = "";
  } else {
    noResults.classList.add("hidden");
    const frag = document.createDocumentFragment();
    filtered.forEach((card) => frag.appendChild(buildCardRow(card)));
    cardTableBody.appendChild(frag);
    cardCountNote.textContent = `Showing ${filtered.length} of ${allCards.length} cards`;
  }
}

function setupSortHeaders() {
  document.querySelectorAll(".card-table th.sortable").forEach((th) => {
    th.addEventListener("click", () => {
      const col = th.dataset.col;

      // Remove old sort classes
      document.querySelectorAll(".card-table th.sortable").forEach((el) => {
        el.classList.remove("sorted-asc", "sorted-desc");
      });

      if (sortState.col === col) {
        sortState.dir = sortState.dir === "asc" ? "desc" : "asc";
      } else {
        sortState.col = col;
        sortState.dir = "asc";
      }

      th.classList.add(sortState.dir === "asc" ? "sorted-asc" : "sorted-desc");
      applyFiltersAndRender();
    });
  });
}

// ─── API Call ─────────────────────────────────────────────────────────────────

async function fetchPlayerData(tag) {
  // We pass the tag without '#'; server handles encoding
  const response = await fetch(`/api/player/${encodeURIComponent(tag)}`);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "An unknown error occurred.");
  }

  return data;
}

// ─── Main Handler ─────────────────────────────────────────────────────────────

async function handleCalculate() {
  hideError();

  const rawTag = tagInput.value;
  const tag = sanitizeTag(rawTag);

  // Basic validation
  if (!tag) {
    showError("Please enter a player tag.");
    tagInput.focus();
    return;
  }
  if (tag.length < 3 || tag.length > 12) {
    showError("Player tags are between 3 and 12 characters. Check and try again.");
    tagInput.focus();
    return;
  }
  // Only alphanumeric
  if (!/^[A-Z0-9]+$/.test(tag)) {
    showError("Player tags can only contain letters and numbers (0-9, A-Z).");
    tagInput.focus();
    return;
  }

  setLoading(true);
  resultsSection.classList.add("hidden");

  try {
    const data = await fetchPlayerData(tag);

    // Populate state
    allCards = data.cards;

    // Reset filters
    rarityFilter.value = "all";
    evoFilter.value = "all";
    cardSearch.value = "";
    sortState = { col: null, dir: "asc" };
    document.querySelectorAll(".card-table th.sortable").forEach((el) => {
      el.classList.remove("sorted-asc", "sorted-desc");
    });

    // Render
    renderPlayerBanner(data.player);
    renderStats(data.stats);
    applyFiltersAndRender();

    // Show results
    resultsSection.classList.remove("hidden");
    resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });

  } catch (err) {
    showError(err.message);
  } finally {
    setLoading(false);
  }
}

// ─── Event Listeners ──────────────────────────────────────────────────────────

calculateBtn.addEventListener("click", handleCalculate);

tagInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleCalculate();
});

// Auto-uppercase input
tagInput.addEventListener("input", () => {
  const pos = tagInput.selectionStart;
  tagInput.value = tagInput.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  tagInput.setSelectionRange(pos, pos);
  if (errorBox && !errorBox.classList.contains("hidden")) hideError();
});

// Filters
rarityFilter.addEventListener("change", applyFiltersAndRender);
evoFilter.addEventListener("change", applyFiltersAndRender);
cardSearch.addEventListener("input", applyFiltersAndRender);

// Reset
resetBtn.addEventListener("click", () => {
  resultsSection.classList.add("hidden");
  tagInput.value = "";
  allCards = [];
  hideError();
  document.getElementById("search-section").scrollIntoView({ behavior: "smooth" });
  setTimeout(() => tagInput.focus(), 400);
});

// ─── Init ─────────────────────────────────────────────────────────────────────
setupSortHeaders();
tagInput.focus();
