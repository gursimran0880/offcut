# Offcut logo

An offcut is the piece left over after a cut. The mark is a letter O with one straight cut through it: the part you keep becomes a C, and the offcut slides away along the cut. O and C are also the first letters of the two halves of the name.

## Files

| Use | Mark | Mark and name |
| --- | --- | --- |
| Colour, on light | `mark-colour.svg` | `logo-colour.svg` |
| Colour, on dark | `mark-colour-on-dark.svg` | `logo-colour-on-dark.svg` |
| One colour, dark ink | `mark-one-colour-dark.svg` | `logo-one-colour-dark.svg` |
| One colour, light ink | `mark-one-colour-light.svg` | `logo-one-colour-light.svg` |

In the app, use `Logo` and `LogoMark` from `src/ui/Logo.tsx`. They take the text colour around them. The shapes there are copies of the ones here, so change both together.

`node tools/make-icons.ts` redraws the app icons and the link preview from `public/icon.svg` and the files here. It needs Chrome.

## Shape

The mark sits on a grid of 64 units.

- The ring has a radius of 26 and is 13 thick.
- The cut leans one unit across for every two up. The offcut has slid 4 across and 8 up along it.
- The gap is 6 wide, so it is still about one and a half pixels when the mark is 16 pixels high.
- The offcut is solid and 14 thick, one more than the ring, because its thin tips make it look lighter.
- Corners are rounded by 1.25.

The letters are drawn for this logo and are not from a font. Curves reach slightly past the straight letters, and level strokes are slightly thinner than upright ones, so they look even. The top of the t has the same lean as the cut.

## Space and size

- Keep clear space of at least a quarter of the mark's height on every side.
- Smallest size: 16 pixels high for the mark, 20 for the mark and name.

## Colours

| Name | Value | Use |
| --- | --- | --- |
| Deep green | `#0B2D1B` | Backgrounds, and the logo on light |
| Leaf green | `#4E7A4A` | The light behind the logo, never the logo itself |
| Amber | `#D9A652` | The offcut |
| Cream | `#EEF1D6` | The logo on dark |

Amber is pale against white. Where the offcut must stand out on a light background, use the one-colour logo.

Do not tilt the mark, close the gap, or move the offcut to another side.
