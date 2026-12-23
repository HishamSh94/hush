// The website's code files (index-AbC123.js). Cloudflare answers any address it doesn't know with the home page,
// which is right for /j/ABCD but wrong for a missing code file: the browser would keep that page, under the file's
// name, for a year. So a missing file gets a real "not found" that nobody keeps.

/** /assets/ is where the files were until 2026-12-23; pages opened before then still ask there. */
export const isCodeFile = (path: string) => /^\/(tv\/)?(files|assets)\//.test(path);

export function missingFileCheck(response: Response): Response {
  // 304: the browser already has this file. A real code file is never a web page.
  if (!(response.headers.get('Content-Type') ?? '').startsWith('text/html') && response.status !== 404) return response;
  return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
}
