# Completion sounds

Source files come from the Freesound library (original file names kept below).
They are copied unchanged into this folder with shorter names.

| File in this folder | Original file |
| --- | --- |
| `bubble-low.wav` | `422811__pinto0lucas__bubble-low.wav` |
| `bubble-medium.wav` | `422812__pinto0lucas__bubble-medium.wav` |
| `bubble-low-2.wav` | `422813__pinto0lucas__bubble-low.wav` |
| `beep.wav` | `528865__cogfirestudios__beep-1.wav` |
| `coin-collect.wav` | `878612__qvantor__coin-collect.wav` |
| `filedelete.wav` | Freesound 74344 — "Plastic 18.wav" by LG (https://freesound.org/people/LG/sounds/74344/), CC BY 4.0 |

`filedelete.wav` is not selectable as a completion sound: it is played when a
task is deleted.

The list of playable ids and the default sound are defined in
`src/utils/soundEffects.js` and mirrored in `lib/Service/SettingsService.php`.
