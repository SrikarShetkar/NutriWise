import { useState } from 'react';
import { ChefHat } from 'lucide-react';

export function FoodPhoto({src, alt, className}: {src: string; alt: string; className: string}) {
  const [failed, setFailed] = useState('');
  if (!src || failed === src) {
    return <span className={'food-placeholder ' + className} aria-hidden="true"><ChefHat size={32} /></span>;
  }
  return <img src={src} alt={alt} className={className} loading="lazy" onError={() => setFailed(src)} />;
}
