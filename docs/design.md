# Design guide

Offcut's look is called Forest Glow: deep green, leaf green, amber and cream, soft light, round shapes and calm type. The palette and mood come from a poster the project owner chose. The glow artwork, icons and layout here were drawn for Offcut, and nothing from the poster itself is in the project.

One idea runs through it: **the footage is the brightest thing on screen.** Working surfaces are almost grey, colour is saved for meaning, and the glow appears only where there is no footage to judge.

## Where things live

| File | What it holds |
| --- | --- |
| `src/ui/tokens.css` | The roles for colour, size, radius, shadow and duration |
| `src/ui/fonts.css` | The interface typeface |
| `src/ui/art/` | The glow and its grain, as small SVG files |
| `src/ui/kit/` | The components, their styles, and one `index.ts` to import from |
| `src/ui/styles.css` | The editor's layout and the parts used once |
| `src/ui/panels.tsx` | The list that drives the icon rail |

## Tokens

**Surfaces.** `--ground` (window), `--surface-1` (panels), `--surface-2` (raised), `--surface-3` (hover, tooltips), `--surface-4` (slider tracks). All share the deep green's hue with very little colour, so they do not tint how footage looks.

**Glass.** `--glass`, `--glass-hover`, `--glass-press`: thin cream over whatever is behind. Buttons, inputs and segmented controls use these instead of borders.

**Text.** `--text` for content, `--text-dim` for labels, `--text-faint` for help and units.

**Accent.** Amber means one of two things: the main action, or where you are now (the playhead, the open panel, a switch that is on, a slider's value).

**Selection.** Cream. A selected clip or caption has a cream outline, and clip handles are cream, so selection is never confused with the playhead.

**Tracks.** Each has a colour and an ink to write on it: `--track-video` green, `--track-captions` olive, `--track-titles` clay, `--track-music` teal.

**Type.** Google Sans Flex with its roundness axis at full, under the SIL Open Font License. Sizes: 11, 12, 13 (default), 15, 22 and a display size for the glow screens. Numbers that change or line up use `font-variant-numeric: tabular-nums`. Archivo stays installed only because captions in the video are drawn with it.

**Space and shape.** Steps of 4, 8, 12, 16, 24, 32 and 48. Radii are 6 (inputs, blocks), 10 (tiles, clips), 14 (panels, dialogs) and a full pill (buttons).

**Motion.** `--fast` for hover and small changes, `--slow` for dialogs and notices. Both become zero when the person asks their system for less motion.

**Glow.** `--glow`, or the `glow` class. Used on the start screen, the drop overlay, the export dialog and full-page messages.

## Contrast

Ratios worked out from the values in `tokens.css`. WCAG AA asks for 4.5 for text and 3 for the parts of a control you need to see.

| Text | ground | surface-1 | surface-2 | surface-3 |
| --- | --- | --- | --- | --- |
| `--text` | 16.9 | 15.6 | 13.8 | 11.7 |
| `--text-dim` | 10.5 | 9.7 | 8.5 | 7.2 |
| `--text-faint` | 7.4 | 6.8 | 6.0 | 5.1 |
| `--accent` | 8.9 | 8.2 | 7.2 | 6.1 |
| `--accent-hover` | 11.1 | 10.2 | 9.0 | 7.6 |
| `--danger` | 9.1 | 8.4 | 7.4 | 6.3 |

| Pair | Ratio |
| --- | --- |
| `--accent-ink` on `--accent` | 8.2 |
| `--selection-ink` on `--selection` | 13.8 |
| `--text` on `--glass` over surface-1 | 12.8 |
| `--text-dim` on `--glass` over surface-1 | 8.0 |
| `--accent-hover` on `--accent-soft` (open rail item) | 8.7 |
| `--danger` on `--danger-surface` | 6.5 |
| `--text` on `--danger-surface` | 12.1 |
| `--track-captions-ink` on its track | 8.1 |
| `--track-titles-ink` on its track | 6.9 |
| `--track-music-ink` on its track | 6.5 |
| Clip name over a pure white picture | 8.8 |
| Clip length over a pure white picture | 5.5 |
| `--selection` outline on surface-1 | 15.6 |
| `--line-strong` on surface-1 (a switch that is off) | 3.8 |

Text on the glow was measured from screenshots of the built site, against the single brightest pixel behind each block of text. Titles and paragraphs were checked on the start screen (1024, 1440 and 1920 wide), the unsupported-browser page (1280 and 1920) and the drop overlay (1440). The lowest was 5.6, for the start screen's title at 1024. The fact pills on the start screen and the "Opening your project" message were not measured.

Two things are below 3 on purpose. `--line` only separates areas and carries no meaning. The empty part of a slider track is 1.7, because the cream knob and the number beside it show the value. `--line-strong` is 2.8 on surface-3, so do not use it for controls there.

## Components

Import from `src/ui/kit/index.ts`. `?` marks an optional prop.

| Component | Props | Notes |
| --- | --- | --- |
| `Button` | `children, variant?, size?, icon?, wide?, disabled?, hint?, shortcut?, onClick?, href?, download?` | `variant`: `primary`, `secondary` (default), `ghost`, `danger`. `size`: `s`, `m`, `l`. With `href` it is a link. |
| `IconButton` | `label, icon, onClick, hint?, shortcut?, size?, variant?, pressed?, disabled?, side?` | `label` is the accessible name and the tooltip. `pressed` makes it a toggle. |
| `Slider` | `label, value, min, max, onChange, onCommit?, step?, initial?, format?, disabled?, bare?` | Double-click returns to `initial`. If `min` is below zero, the bar grows from `initial`. `bare` shows only the track. |
| `Segmented` | `label, value, options, onChange, iconsOnly?, wide?` | Options: `{ value, label, icon?, hint? }`. Up to about four. |
| `Select` | `label, value, options, onChange, disabled?` | Options: `{ value, label }`. The browser's own list. |
| `Switch` | `label, checked, onChange, disabled?` | For settings that apply at once. |
| `Tabs` | `label, value, items, onChange, controls, variant?` | `variant`: `line` (default) or `rail`. `controls` is the id of the tab panel. |
| `Field` | `label, children, hint?, inline?, group?` | A label for any input. Use `group` when the child names itself, as Segmented does. |
| `Section` | `title, children, startClosed?, action?` | Collapses. Remembers its state by title while the page is open. |
| `Details` | `rows` | Pairs of term and value. |
| `MenuButton` | `label, icon, items` | Items: `{ label, icon?, shortcut?, danger?, disabled?, onSelect }`, or `null` for a line. |
| `Menu` | `label, items, at, onClose, opener?` | Opens at a point, for right-click. |
| `Dialog` | `title, onClose, children, art?` | Modal. `art` adds a picture beside the content, over the glow. |
| `DialogActions` | `children` | Ends a dialog. The main action goes last. |
| `Tooltip` | `children, text?, shortcut?, side?` | `Button` and `IconButton` already include one. |
| `Keys` | `children` | A keyboard shortcut, such as `Ctrl + Z`. |
| `PresetTile` | `name, selected, onSelect, children, disabled?` | `children` is the 16:9 preview. |
| `PresetGrid` | `label, children` | Lays out tiles. |
| `EmptyState` | `title, icon?, children?, action?` | For an empty panel. |

### Sliders and undo

`onChange` runs on every movement and `onCommit` when an adjustment ends. Pass `finishEdit` as `onCommit` and give the edit a tag in `actions.ts`, and a whole drag becomes one undo step. `onCommit` can run more than once for one adjustment, so it must be safe to repeat.

## Adding to the editor

- **A panel.** Add its id to `EditorState['panel']` in the store, then give its entry in `PANELS` a `Panel` component. Entries without one are not shown.
- **Controls for a clip.** Pass `Section`s as children of `<Inspector>` in `App.tsx`. They show above the clip's facts while a clip is selected, and read it with `useSelectedClip()`.
- **A lane.** In `Timeline.tsx`, add a `TrackHeader` and a `lane` with the same `data-track`, in the same order. Heights and colours for `titles` and `music` are already in `styles.css`. Give blocks the class `track-block`.
- **An action on clips.** Add it to `clipMenu.ts`, and it appears in both the right-click menu and the inspector.

## Do and don't

| Do | Don't |
| --- | --- |
| Keep one primary button in view | Use amber for decoration or a third meaning |
| Use the role tokens, such as `--text-dim` | Use `--leaf` or a hex value in a component |
| Keep the glow away from footage being edited | Put the glow behind panels, lists or the timeline |
| Put text on the glow at the bottom, where it is dark | Put text on its amber corner |
| Hide a feature until it works | Show a control that does nothing |
| Write what will happen: "Trim start to the playhead" | Write slogans or clever labels |
| Set sizes from script through `style` in React | Add `<style>` elements, inline scripts or outside files: the site's security policy blocks them |
