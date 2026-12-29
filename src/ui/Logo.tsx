/** The Offcut logo, drawn as paths so it needs no font. docs/brand/README.md explains the shape. */

const RING =
  'M45.87 11.41A26 26 0 1 0 23.05 57.05A1.25 1.25 0 0 0 24.5 56.41L29.36 46.7A1.25 1.25 0 0 0 28.39 44.9A13 13 0 1 1 39.36 22.98A1.25 1.25 0 0 0 41.37 22.67L46.23 12.96A1.25 1.25 0 0 0 45.87 11.41z';
const OFFCUT = 'M56.27 10.58A26 26 0 0 1 36.63 49.87A1.25 1.25 0 0 1 35.38 48.06L54.08 10.67A1.25 1.25 0 0 1 56.27 10.58z';
const WORD =
  'M74 32.04A17.67 17.86 0 1 1 109.34 32.04A17.67 17.86 0 1 1 74 32.04zM80.45 32.04A11.22 12.21 0 1 0 102.89 32.04A11.22 12.21 0 1 0 80.45 32.04zM116.16 49.4V29.81H112.44V24.6H116.16V23.05A9.61 9.61 0 0 1 125.77 13.44H129.18V18.9H126.08A3.72 3.97 0 0 0 122.36 22.86V24.6H128.56V29.81H122.36V49.4zM131.66 49.4V29.81H127.94V24.6H131.66V23.05A9.61 9.61 0 0 1 141.27 13.44H144.68V18.9H141.58A3.72 3.97 0 0 0 137.86 22.86V24.6H144.06V29.81H137.86V49.4zM168.55 28.25A12.71 12.83 0 1 0 168.55 45.75L164.01 42.03A6.51 7.38 0 1 1 164.01 31.97zM173.51 24.6H179.71V38.55A5.27 5.58 0 0 0 190.25 38.55V24.6H196.45V38.24A11.47 11.59 0 0 1 173.51 38.24zM203.89 19.02L210.09 16.07V24.6H216.29V29.81H210.09V41.03A3.1 3.1 0 0 0 213.19 44.13H216.29V49.4H212.26A8.37 8.37 0 0 1 203.89 41.03V29.81H200.17V24.6H203.89z';

const AMBER = '#D9A652';

interface LogoProps {
  /** Height in pixels. */
  size?: number;
  /** Draws every part in the text colour, instead of an amber offcut. */
  mono?: boolean;
  /** Read out by screen readers. Without one, the drawing is hidden from them as decoration. */
  label?: string;
  className?: string;
}

const drawing = (width: number, { size = 24, mono = false, label, className }: LogoProps, word?: string) => (
  <svg
    viewBox={`0 0 ${width} 64`}
    width={(size * width) / 64}
    height={size}
    fill="currentColor"
    className={className}
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
  >
    <path d={RING} />
    <path d={OFFCUT} fill={mono ? undefined : AMBER} />
    {word && <path d={word} />}
  </svg>
);

/** The mark alone. Give it a `label` where no text beside it says "Offcut". */
export const LogoMark = (props: LogoProps) => drawing(64, props);

/** The mark and the word "Offcut". Pass `label=""` to hide it from screen readers. */
export const Logo = ({ label = 'Offcut', ...props }: LogoProps) => drawing(220, { ...props, label }, WORD);
