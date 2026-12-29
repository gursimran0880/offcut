import { useEditor } from '../state/store.ts';

const MAX = 24;
let fitted = 1;

/** The timeline reports the scale at which everything fits, so zooming can start from it. */
export const setFitted = (scale: number) => (fitted = scale);

const zoomTo = (scale: number) => useEditor.setState({ zoom: scale <= fitted ? null : Math.min(MAX, scale) });

export const zoomBy = (factor: number) => zoomTo((useEditor.getState().zoom ?? fitted) * factor);

/** Zoom as a slider position from 0 (everything fits) to 100. Each step feels the same size. */
export const zoomLevel = (zoom: number | null, fits: number) => (zoom === null ? 0 : (Math.log(zoom / fits) / Math.log(MAX / fits)) * 100);
export const setZoomLevel = (level: number) => zoomTo(fitted * (MAX / fitted) ** (level / 100));
