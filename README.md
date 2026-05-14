# ♛ Clash Royale Collection Level Calculator

A full-stack web app that fetches your Clash Royale card collection and calculates your **Collection Level** using the official Clash Royale API.

---

## 🚀 Quick Start

### 1. Get an API Key

1. Go to [https://developer.clashroyale.com/](https://developer.clashroyale.com/)
2. Log in and click **"My Account"**
3. Create a new **Key** — whitelist your server's IP address (use `0.0.0.0/0` for local dev if needed)
4. Copy the generated API key

### 2. Set Up the Project

```bash
# Clone / extract the project folder, then:
cd clash-royale-calculator
npm install
```

### 3. Configure Your API Key

Edit the `.env` file:

```env
CLASH_ROYALE_API_KEY=your_actual_api_key_here
PORT=3000
```

### 4. Run the Server

```bash
npm start
```

Open your browser at → **http://localhost:3000**

For development with auto-reload:
```bash
npm run dev
```

---

## 📊 Collection Level Formula

```
Collection Level = Sum of all card levels + Evolution/Hero bonuses
```

| `evolutionLevel` in API | Meaning              | Bonus |
|-------------------------|----------------------|-------|
| `0` or missing          | No evolution / hero  | +0    |
| `1`                     | Evolution unlocked   | +5    |
| `2`                     | Hero unlocked        | +5    |
| `3+`                    | Both evo + hero      | +10   |

---

## 📁 Project Structure

```
clash-royale-calculator/
│
├── server.js          ← Express backend (API proxy + static serving)
├── .env               ← API key (never commit this!)
├── package.json
├── README.md
│
└── public/
    ├── index.html     ← App shell & layout
    ├── style.css      ← Dark royal theme
    └── script.js      ← All frontend logic
```

---

## 🔌 API Endpoint

`GET /api/player/:tag`

Returns:
```json
{
  "player": { "name": "...", "tag": "...", "trophies": 7500 },
  "stats": {
    "totalCards": 109,
    "totalCardLevels": 1203,
    "totalEvolutionBonus": 35,
    "collectionLevel": 1238
  },
  "cards": [ { "name": "Giant", "level": 10, "rarity": "rare", "evolutionLevel": 1, "evolutionBonus": 5 }, ... ]
}
```

---

## ✨ Features

- 🔍 Player tag lookup with input validation
- 📊 Animated stat counters
- 🃏 Full card table with icons from the API
- 🏅 Rarity colour-coded badges
- ⚡ Evolution & Hero type labels
- 🔎 Filter by rarity, evo status, or card name
- ↕️ Sortable columns
- 📱 Fully mobile responsive
- 🌑 Dark royal theme with gold accents

---

## 🛡 Notes

- Player tags are **not** case-sensitive — the app handles normalisation
- You **must** whitelist your IP on the Clash Royale developer portal
- This app is **not affiliated with Supercell**
