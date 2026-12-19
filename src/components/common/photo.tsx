import Image from 'next/image';
import { PHOTOS } from '@/components/layout/photo-credits';

/** A photo slot: the frame sets the crop, so a real trek photo can replace the stand-in later. */
export function Photo({
  photo,
  slot,
  sizes,
  priority = false,
  position = '50% 50%',
  className,
}: {
  photo: keyof typeof PHOTOS;
  slot: string;
  sizes: string;
  priority?: boolean;
  position?: string;
  className?: string;
}) {
  const { src, alt } = PHOTOS[photo];
  return (
    <div data-photo={slot} data-alt={alt} className={className}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} style={{ objectPosition: position }} />
    </div>
  );
}

