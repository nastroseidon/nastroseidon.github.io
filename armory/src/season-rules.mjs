// Season facts that the game data doesn't carry (what a season removes, launch date, sources).
// Edit this when a season is announced; src/season.mjs applies it. Dates are the season's launch day.
// Each note: text, title, effect (nerf | buff | changed | added), mentions (names the app matches against
// the player's items, aspects and skills), source (ptr = test-server notes, shown as unconfirmed;
// livestream / announcement; patch-notes or confirmed:true once checked against the live patch notes), date.
// crafting.cube: the season's Horadric Cube recipes that upgrade plans use (name, cost, what it keeps).
// scarce (optional): the material in short supply; upgrade plans then offer that recipe only when it is likely to help.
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
   "crafting": {
    "source": "https://d4guides.gg/en/guides/crafting-items/horadric-cube-recipes-in-season-16-every-cost-and-what-s-new",
    "cube": [
     {
      "key": "affix-value-reroll",
      "name": "Affix Value Reroll",
      "cost": "1 Attuned + 100 Raw Primordial Dust",
      "scarce": "Attuned Primordial Dust",
      "scarceNote": "Attuned Primordial Dust drops far less in Season 16 than before. Uber Tristram is the steadiest source; Nightmare Dungeon chests drop it now and then.",
      "items": "Rare or better, not Mythic; also works on Talisman items (Charms)",
      "keeps": "Greater, tempered and enchanted affixes, Transfigured affixes, and Legendary or Unique powers",
      "text": "Rerolls the values of every base affix; the affix types stay."
     },
     {
      "key": "chaotic-reroll",
      "name": "Chaotic Reroll",
      "cost": "1 Refined + 15 Raw Primordial Dust",
      "items": "Magic, Rare or Legendary",
      "text": "Swaps a random affix for one from another category."
     },
     {
      "key": "focused-reroll",
      "name": "Focused Reroll",
      "cost": "1 Refined + 15 Raw Primordial Dust + a Tuning Prism",
      "items": "Magic, Rare or Legendary",
      "text": "Swaps a random affix for one from the prism's category."
     },
     {
      "key": "craft-unique-charm",
      "scope": "talisman",
      "name": "Craft Unique Charm",
      "cost": "1 Ancestral Unique + 3 Unique Charms + 1 Enhanced + 50 Raw Primordial Dust + 100 Infused Horadric Resin",
      "items": "An Ancestral Unique (item power 900); some Uniques are excluded",
      "text": "Turns that Unique item into a Unique Charm that carries the item's Unique power. The power is the item's own, not a Codex aspect you pick.",
      "source": "Maxroll Horadric Cube page (checked 2026-12-11); the 900 item power is from Nick's note, Maxroll lists none"
     },
     {
      "key": "reroll-set-charm",
      "scope": "talisman",
      "name": "Reroll Charm Set",
      "cost": "1 Set Charm + 25 Raw Primordial Dust + 50 Infused Horadric Resin",
      "items": "A Set Charm",
      "text": "Turns a Set Charm into a different Charm of the same set. An Ancestral Charm stays Ancestral; a Charm that isn't Ancestral can't become one.",
      "source": "Maxroll Horadric Cube page (checked 2026-12-11)"
     },
     {
      "key": "horadric-reroll",
      "scope": "talisman",
      "name": "Horadric Reroll",
      "cost": "1 Pure + 100 Raw Primordial Dust + 100 Infused Horadric Resin",
      "items": "A Legendary, Set, Unique or Mythic Talisman item (Charms count)",
      "text": "Rerolls which base affixes the Charm has. Charm set bonuses, Unique powers, Seal affixes and Seal Mythic powers don't change.",
      "source": "Maxroll Horadric Cube page (checked 2026-12-11)"
     }
    ]
   },
   "unavailable": [
    {
     "kind": "runeword",
     "reason": "Runewords are not in Season 16. Blizzard said in the Nov 24, 2026 developer livestream that the Season 15 runewords are absent at launch and should return in a later season, with no date."
    }
   ],
   "notes": [
    {
     "text": "Blood Wave's Damage Bonus upgrade drops from 30%[x] to 20%[x], and Blood Wave hitting too often with Kessime's Legacy is fixed.",
     "title": "Blood Wave damage upgrade",
     "effect": "nerf",
     "mentions": ["Blood Wave", "Kessime's Legacy"],
     "source": "ptr",
     "date": "Oct 22, 2026"
    },
    {
     "text": "Blood Orbs heal 10% of Maximum Life instead of 15%.",
     "title": "Blood Orb healing",
     "effect": "nerf",
     "mentions": ["Blood Orb", "necromancer"],
     "source": "ptr",
     "date": "Oct 22, 2026"
    },
    {
     "text": "Book of the Dead: Skirmisher Warriors now give 5% Critical Strike Chance and 10% Attack Speed. Shadow Mages give 40 Maximum Essence instead of 20.",
     "title": "Book of the Dead minions",
     "effect": "buff",
     "mentions": ["Book of the Dead", "necromancer"],
     "source": "ptr",
     "date": "Oct 22, 2026"
    },
    {
     "text": "Horadric items: a new Horadric Cube recipe turns a Legendary into a Horadric item (costs 5 Set Charms); Horadric jewelry counts as one piece of the Talisman set named on it.",
     "title": "Horadric items",
     "effect": "added",
     "mentions": ["Horadric"],
     "source": "livestream",
     "date": "Nov 24, 2026"
    },
    {
     "text": "Necromancer Horadric affix Word of the Blood Binder: +7–10%[x] damage while Healthy (was +7–10% for 4 seconds after picking up a Blood Orb).",
     "title": "Word of the Blood Binder",
     "effect": "changed",
     "mentions": ["Word of the Blood Binder", "Blood Binder"],
     "source": "ptr",
     "date": "Oct 22, 2026"
    }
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
