import { useEffect, useRef } from 'react';
import { useEditor } from '../state/store.ts';

/** The picture nearest to `frame` of a video. */
export function Still({ assetId, frame }: { assetId: string; frame: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const visuals = useEditor((s) => s.visuals[assetId]);
  const thumb = visuals && (visuals.thumbs[Math.min(visuals.thumbs.length - 1, Math.round(frame / visuals.step))] ?? visuals.thumbs.find(Boolean));
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !thumb) return;
    canvas.width = thumb.width;
    canvas.height = thumb.height;
    canvas.getContext('2d')!.drawImage(thumb, 0, 0);
  }, [thumb]);
  return <canvas ref={ref} className="still" aria-hidden="true" />;
}
