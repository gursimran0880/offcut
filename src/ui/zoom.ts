import { useEditor } from '../state/store.ts';

const MAX = 24;
let fitted = 1;

/** The timeline reports the scale at which everything fits, so zooming can start from it. */
export const setFitted = (scale: number) => (fitted = scale);

export function zoomBy(factor: number) {
  useEditor.setState(({ zoom }) => {
    const next = Math.min(MAX, (zoom ?? fitted) * factor);
    return { zoom: next <= fitted ? null : next };
  });
}
