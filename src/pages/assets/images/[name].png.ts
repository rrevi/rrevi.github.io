import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { APIRoute, GetStaticPaths } from 'astro';

// Read from the project root: import.meta.url points into dist/ once bundled.
const imageDir = join(process.cwd(), 'src', 'assets', 'images');

// Publish the original PNG URLs from the same files used for optimized post images.
export const getStaticPaths: GetStaticPaths = async () => {
  const files = await readdir(imageDir);
  return files
    .filter((file) => file.endsWith('.png'))
    .map((file) => ({
      params: { name: basename(file, '.png') },
      props: { file },
    }));
};

export const GET: APIRoute = async ({ props }) => {
  const file: string = props.file;
  const data = await readFile(join(imageDir, file));
  return new Response(data, {
    headers: { 'Content-Type': 'image/png' },
  });
};
