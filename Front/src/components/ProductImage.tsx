import type { ImgHTMLAttributes } from 'react';

const PLACEHOLDER = '/images/operations/plato-placeholder.svg';

// Inactive products can still have valid historical photos. Only substitute
// missing/failed images; do not remove order lines or assign another dish's photo.
export function ProductImage({ src, alt = '', ...props }: Omit<ImgHTMLAttributes<HTMLImageElement>, 'onError'>) {
  const source = src?.trim() || PLACEHOLDER;
  return <img {...props} key={source} src={source} alt={alt} onError={event => {
    const image = event.currentTarget;
    if (image.getAttribute('src') !== PLACEHOLDER) image.src = PLACEHOLDER;
    else image.style.display = 'none';
  }} />;
}
