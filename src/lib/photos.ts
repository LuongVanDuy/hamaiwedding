import type { ImageMetadata } from 'astro';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/photos/*.jpg', { eager: true });

export const photos: Record<string, ImageMetadata> = Object.fromEntries(
  Object.entries(files).map(([path, module]) => [path.split('/').pop()!.replace(/\.jpg$/, ''), module.default]),
);

export function photo(name: string): ImageMetadata {
  const image = photos[name];
  if (!image) throw new Error(`Missing photo: ${name}`);
  return image;
}
