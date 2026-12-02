import { useEffect, useState, type ImgHTMLAttributes } from 'react';
import { photoUrl } from '../data/remote';

/** Shows a stored photo (fetches a short-lived private link) or a photo still on the phone. */
export function Photo({ path, ...rest }: { path: string } & Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'>) {
  const [src, setSrc] = useState(path.startsWith('data:') ? path : '');
  useEffect(() => { let on = true; photoUrl(path).then(u => on && setSrc(u)); return () => { on = false; }; }, [path]);
  return src ? <img src={src} alt="" {...rest} /> : <span aria-hidden style={{ display: 'inline-block', width: 44, height: 44, borderRadius: 6, background: 'var(--border)' }} />;
}

/** Shrink a photo on the phone before sending it (faster on mobile data, smaller storage). */
export async function compressImage(file: File, maxSide = 1280, quality = 0.75): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } finally { URL.revokeObjectURL(url); }
}
