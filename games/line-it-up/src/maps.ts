// Country shapes for Line It Up, on the server only: the screens get the picture, never the name.
// The shapes come from Natural Earth (public domain): scripts/line-it-up-maps.mjs
import shapes from './data/shapes.json' with { type: 'json' };

/** The shape of a country as a whole picture, or null when we have none. */
export const mapPicture = (name: string): string | null =>
  Object.hasOwn(shapes, name)
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" width="360" height="240"><path fill="#d9ecff" d="M0 0h120v80H0z"/><path fill="#1f9d57" stroke="#1f9d57" stroke-width=".6" stroke-linejoin="round" fill-rule="evenodd" d="${(shapes as Record<string, string>)[name]}"/></svg>`
    : null;
