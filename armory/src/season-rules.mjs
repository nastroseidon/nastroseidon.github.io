// Season facts that the game data doesn't carry (what a season removes, launch date, sources).
// Edit this when a season is announced; src/season.mjs applies it. Dates are the season's launch day.
export const SEASON_RULES={
 "updated": "2026-11-28",
 "seasons": [
  {
   "season": 16,
   "name": "Season of Tyrael's Gambit",
   "patch": "3.3.0",
   "starts": "2026-12-01",
   "realms": [
    "seasonal"
   ],
   "status": "announced",
   "unavailable": [
    {
     "kind": "runeword",
     "reason": "Runewords are not in Season 16. Blizzard said in the Nov 24, 2026 developer livestream that the Season 15 runewords are absent at launch and should return in a later season, with no date."
    }
   ],
   "notes": [
    "Blood Wave's Damage Bonus upgrade drops from 30%[x] to 20%[x], and Blood Wave hitting too often with Kessime's Legacy is fixed (PTR notes, Oct 22, 2026).",
    "Blood Orbs heal 10% of Maximum Life instead of 15%.",
    "Book of the Dead: Skirmisher Warriors now give 5% Critical Strike Chance and 10% Attack Speed. Shadow Mages give 40 Maximum Essence instead of 20.",
    "Horadric items: a new Horadric Cube recipe turns a Legendary into a Horadric item (costs 5 Set Charms); Horadric jewelry counts as one piece of the Talisman set named on it.",
    "Necromancer Horadric affix Word of the Blood Binder: +7–10%[x] damage while Healthy (was +7–10% for 4 seconds after picking up a Blood Orb)."
   ],
   "sources": [
    {
     "label": "Blizzard patch notes",
     "url": "https://news.blizzard.com/en-us/article/24316980/diablo-iv-patch-notes"
    },
    {
     "label": "Icy Veins: runewords return in a later season",
     "url": "https://www.icy-veins.com/d4/news/runewords-will-be-returning-in-a-later-season-in-diablo-4/"
    },
    {
     "label": "PureDiablo livestream recap (Nov 25, 2026)",
     "url": "https://www.purediablo.com/diablo-4-season-16-livestream-ecap-war-plans-horadric-gear-and-what-stays-from-season-15"
    },
    {
     "label": "3.3.0 PTR notes (Oct 22, 2026)",
     "url": "https://www.duskforge.gg/news/diablo-4-3-3-0-season-16-ptr-patch-notes"
    }
   ]
  }
 ]
};
