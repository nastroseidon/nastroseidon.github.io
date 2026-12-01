# Slot game artwork

All art is original (no existing commercial titles, logos or characters). Made with the OpenArt connector (Seedream 5.5); the `vault-open-*` frames are procedural.

## Per-game files (`art/<game-id>/`)

- `logo.png` 1024x384 transparent
- `bg-portrait.jpg` 1080x1920, `bg-landscape.jpg` 1920x1080 (calm centre)
- `feature-intro.png`, `feature-outro.png` 1080x1920 transparent overlays (lantern-charms has no outro)
- `feature-banner.png` 1024x192
- `bonus-counter.png` 512x192 (blank number window; draw the number in code)
- `win-celebration.png` 1080x1920 overlay, no text, semi-transparent with a clear centre (may need tuning over the reels)
- `symbols/<id>.png` 512x512 transparent, lowercase ids
- `contact-sheet.jpg` review only

## Symbols and extras

- **bison-relay**: symbols `a b e f m t w`; extras `bison-locked.png`
- **coin-vault**: symbols `c g k r s v w`; extras `vault-meter.png vault-open-1.png vault-open-2.png vault-open-3.png`
- **ember-lanes**: symbols `b e f k l s w`
- **gust-garden**: symbols `b g h l p s w`; extras `multiplier-badge.png`
- **haunt-relay**: symbols `b h k m o p w`; extras `haunt-locked.png`
- **jade-relay**: symbols `d f j p t w y`; extras `jade-locked.png`
- **lantern-charms**: symbols `b f k l p q w`; extras `boost-banner.png charm-meter.png`
- **savanna-respin**: symbols `a e g l m w z`; extras `savanna-locked.png`

## Notes for game code

- Wild is `w` (WILD text). Scatters with BONUS text: `s` in ember-lanes, `g` in gust-garden (in gust-garden `s` is Stone).
- Hold-coin symbols have a blank value plaque; draw values in code: `j` jade-relay, `c` coin-vault, `m` savanna-respin, `b` bison-relay, `o` haunt-relay. `q` in lantern-charms is the meter charm.
- `*-locked.png` (jade, savanna, bison, haunt) are 512x512 ring frames with a transparent centre.
- coin-vault: `vault-open-1..3.png` 1080x1920, `vault-meter.png` 1024x192. lantern-charms: `charm-meter.png`, `boost-banner.png` 1024x192. gust-garden: `multiplier-badge.png` 384x384, blank centre.
- Nothing in the code references these files yet.
