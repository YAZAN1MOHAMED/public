require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fetch = require("node-fetch");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.CLASH_ROYALE_API_KEY;

// ─── Export for Vercel serverless ─────────────────────────────────────────
module.exports = app;

// ─── Middleware ─────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));


// ─── Helper: sanitize player tag ─────────────────────────────────────────────
function sanitizeTag(tag) {
  return tag.trim().replace(/^#/, "").toUpperCase();
}

// ─── Helper: evolution / hero bonus ──────────────────────────────────────────
function getEvolutionBonus(evolutionLevel) {
  if (!evolutionLevel || evolutionLevel === 0) return 0;
  if (evolutionLevel === 1) return 5;  // Evolution unlocked
  if (evolutionLevel === 2) return 5;  // Hero unlocked
  if (evolutionLevel >= 3) return 10;  // Both evolution + hero
  return 0;
}

// ─── Helper: rarity level bonus ──────────────────────────────────────────────
// Added to each card's level before summing into Collection Level
function getRarityBonus(rarity) {
  switch ((rarity || "").toLowerCase()) {
    case "rare": return 2;
    case "epic": return 5;
    case "legendary": return 8;
    case "champion": return 10;
    default: return 0;  // common (incl. tower troops that are common)
  }
}

// ─── Helper: normalise a single raw card object ───────────────────────────────
function processCard(raw, cardType) {
  const evolutionLevel = raw.evolutionLevel || 0;
  const evolutionBonus = getEvolutionBonus(evolutionLevel);
  const rarity = raw.rarity || "common";
  const rarityBonus = getRarityBonus(rarity);
  const level = (raw.level + rarityBonus) || 0;

  return {
    name: raw.name,
    id: raw.id,
    level,
    maxLevel: raw.maxLevel || 14,
    rarity,
    cardType,                          // "card" | "tower_troop"
    evolutionLevel,
    evolutionBonus,
    rarityBonus,
    cardScore: level + rarityBonus + evolutionBonus,
    count: raw.count || 0,
    iconUrl: raw.iconUrls?.medium || null,
  };
}

// ─── API Route: GET /api/player/:tag ─────────────────────────────────────────
app.get("/api/player/:tag", async (req, res) => {
  const rawTag = req.params.tag;
  console.log(`[API] /api/player/:tag request received for tag: ${rawTag}`);

  // Validate API key is set
  if (!API_KEY) {
    console.error("[API] API_KEY is not set in environment variables");
    return res.status(500).json({
      error: "Server misconfiguration",
      message:
        "API key is not set. Please add your Clash Royale API key to the .env file.",
    });
  }

  // Sanitize and encode the tag
  const cleanTag = sanitizeTag(rawTag);

  if (!cleanTag || cleanTag.length < 3) {
    console.warn(`[API] Invalid tag provided: ${cleanTag}`);
    return res.status(400).json({
      error: "Invalid tag",
      message: "Please enter a valid player tag (e.g. #ABC123).",
    });
  }

  const encodedTag = encodeURIComponent(`#${cleanTag}`);
  const apiUrl = `https://api.clashroyale.com/v1/players/${encodedTag}`;
  console.log(`[API] Fetching from Clash Royale API: ${apiUrl}`);

  try {
    const response = await fetch(apiUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        Accept: "application/json",
      },
    });

    console.log(`[API] Clash Royale API response status: ${response.status}`);

    // Handle non-OK responses from Clash Royale API
    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      console.error(`[API] Clash Royale API error:`, { status: response.status, errorBody });
      
      if (response.status === 404) {
        return res.status(404).json({
          error: "Player not found",
          message: `No player found with tag #${cleanTag}. Double-check and try again.`,
        });
      }
      if (response.status === 403) {
        return res.status(403).json({
          error: "Forbidden",
          message:
            "Your API key may be invalid or your IP is not whitelisted. Check developer.clashroyale.com.",
        });
      }
      if (response.status === 429) {
        return res.status(429).json({
          error: "Rate limited",
          message: "Too many requests. Please wait a moment and try again.",
        });
      }
      return res.status(response.status).json({
        error: "API error",
        message:
          errorBody.message ||
          `Clash Royale API returned status ${response.status}.`,
      });
    }

    const data = await response.json();
    console.log(`[API] Successfully parsed Clash Royale API response for player: ${data.name}`);

    // ─── Combine regular cards + support/tower troop cards ───────────────────
    // The API returns battle cards in `cards` and tower troops in `supportCards`
    // (field name used by Supercell). We include both in the calculation.
    const regularCards = (data.cards || []).map((c) => processCard(c, "card"));
    const towerTroopCards = (data.supportCards || []).map((c) => processCard(c, "tower_troop"));
    const cards = [...regularCards, ...towerTroopCards];

    // ─── Calculate totals ────────────────────────────────────────────────────
    const totalCardLevels = cards.reduce((sum, c) => sum + c.level, 0);
    const totalRarityBonus = cards.reduce((sum, c) => sum + c.rarityBonus, 0);
    const totalEvolutionBonus = cards.reduce((sum, c) => sum + c.evolutionBonus, 0);
    const collectionLevel = totalCardLevels + totalEvolutionBonus;

    // ─── Build and return response ───────────────────────────────────────────
    const result = {
      player: {
        name: data.name,
        tag: data.tag,
        expLevel: data.expLevel,
        trophies: data.trophies,
        arena: data.arena?.name || null,
        clan: data.clan?.name || null,
      },
      stats: {
        totalCards: cards.length,
        regularCardCount: regularCards.length,
        towerTroopCount: towerTroopCards.length,
        totalCardLevels,
        totalEvolutionBonus,
        collectionLevel,
      },
      cards,
    };

    console.log(`[API] Sending response for player ${data.name} with ${cards.length} cards`);
    return res.json(result);
  } catch (err) {
    console.error("[API] Unexpected error in /api/player/:tag route:", err);
    return res.status(500).json(
      {
        error: "Server error",
        message:
          "Something went wrong while fetching player data. Please try again.",
      }
    );
  }
});

// ─── Catch-all: serve frontend ────────────────────────────────────────────────
app.get("*", (req, res) => {
  console.log(`[SERVER] Serving index.html for request: ${req.path}`);
  res.sendFile(path.join(__dirname, "index.html"));
});

// ─── Start server ────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🏆 Clash Royale Collection Calculator`);
  console.log(`   Server running at: http://localhost:${PORT}`);
  console.log(
    `   API Key: ${API_KEY && API_KEY !== "your_api_key_here" ? "✅ Set" : "❌ NOT SET — edit .env"}`
  );
  console.log(`\n   Press Ctrl+C to stop.\n`);
});
