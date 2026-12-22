/**
 * Node server for hosts other than Vercel (see docs/hostinger.md). It applies
 * the routing and headers of vercel.json and calls the same api/ handlers.
 */
import {readFile, stat} from 'node:fs/promises';
import {createServer, type IncomingMessage, type ServerResponse} from 'node:http';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import ops from '../api/ops.js';
import page from '../api/page.js';
import sitemap from '../api/sitemap.js';
import {setShellReader, type Req, type Res} from '../server/seo/http.js';

type Handler = (req: Req, res: Res) => unknown;
type Query = Req['query'];

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
const COMPRESSIBLE = /^(text\/|application\/(json|xml|manifest)|image\/svg)/;
const MAX_BODY = 1_000_000;

const rewrite = (pathname: string): {handler: Handler; query: Query} | null => {
  const named: Record<string, [Handler, Query]> = {
    '/sitemap.xml': [sitemap, {f: 'index'}],
    '/sitemap-pages.xml': [sitemap, {f: 'pages'}],
    '/sitemap-categories.xml': [sitemap, {f: 'categories'}],
    '/sitemap-cities.xml': [sitemap, {f: 'cities'}],
    '/llms.txt': [ops, {op: 'llms'}],
    '/mcp': [ops, {op: 'mcp'}],
    '/api/ops': [ops, {}],
    '/api/page': [page, {}],
    '/api/sitemap': [sitemap, {}],
  };
  if (Object.hasOwn(named, pathname)) return {handler: named[pathname][0], query: named[pathname][1]};
  const listings = pathname.match(/^\/sitemap-listings-([^/]+)\.xml$/);
  if (listings) return {handler: sitemap, query: {f: 'listings', n: listings[1]}};
  const key = pathname.match(/^\/([a-f0-9]{32})\.txt$/);
  if (key) return {handler: ops, query: {op: 'indexnow-key', key: key[1]}};
  return null;
};

const send = (request: IncomingMessage, response: ServerResponse, body: Buffer | string) => {
  let data = Buffer.from(body);
  const type = String(response.getHeader('content-type') ?? '');
  if (data.length > 1024 && COMPRESSIBLE.test(type) && /\bgzip\b/.test(String(request.headers['accept-encoding'] ?? ''))) {
    data = gzipSync(data);
    response.setHeader('Content-Encoding', 'gzip');
    const vary = response.getHeader('vary');
    response.setHeader('Vary', vary ? `${vary}, Accept-Encoding` : 'Accept-Encoding');
  }
  response.setHeader('Content-Length', data.length);
  response.end(request.method === 'HEAD' ? undefined : data);
};

const readBody = async (request: IncomingMessage): Promise<string | undefined> => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw Object.assign(new Error('body too large'), {status: 413});
    chunks.push(chunk as Buffer);
  }
  return chunks.length ? Buffer.concat(chunks).toString('utf8') : undefined;
};

const redirect = (response: ServerResponse, location: string) => {
  response.writeHead(308, {Location: location});
  response.end();
};

export const createApp = (dist: string) => {
  const root = path.resolve(dist);
  setShellReader(() => readFile(path.join(root, 'app-shell.html'), 'utf8'));

  const serveFile = async (request: IncomingMessage, response: ServerResponse, pathname: string): Promise<boolean> => {
    const file = path.join(root, pathname);
    if (!file.startsWith(root + path.sep) || !(await stat(file).catch(() => null))?.isFile()) return false;
    const association = pathname === '/.well-known/apple-app-site-association';
    response.setHeader('Content-Type', association ? 'application/json' : TYPES[path.extname(file)] ?? 'application/octet-stream');
    if (pathname.startsWith('/assets/')) response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    else if (/\.(png|ico|svg|webp|jpg|jpeg|webmanifest)$/.test(pathname)) {
      response.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    } else if (association || pathname.endsWith('/server-card.json')) response.setHeader('Cache-Control', 'public, max-age=3600');
    else response.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    if (pathname.endsWith('/server-card.json')) response.setHeader('Access-Control-Allow-Origin', '*');
    if (pathname === '/app-shell.html') response.setHeader('X-Robots-Tag', 'noindex');
    if (pathname === '/seo-admin.html') response.setHeader('X-Robots-Tag', 'noindex, nofollow');
    send(request, response, await readFile(file));
    return true;
  };

  const run = async (request: IncomingMessage, response: ServerResponse, handler: Handler, query: Query) => {
    const raw = request.method === 'GET' || request.method === 'HEAD' ? undefined : await readBody(request);
    const res: Res = {
      status: code => ((response.statusCode = code), res),
      setHeader: (name, value) => (response.setHeader(name, value), res),
      send: body => send(request, response, body),
      json: body => {
        response.setHeader('Content-Type', 'application/json; charset=utf-8');
        send(request, response, JSON.stringify(body));
      },
      redirect: (code, url) => {
        response.writeHead(code, {Location: url});
        response.end();
      },
    };
    await handler({method: request.method, url: request.url, headers: request.headers, query, body: raw}, res);
  };

  const route = async (request: IncomingMessage, response: ServerResponse) => {
    // Not `new URL(request.url, base)`: a path starting with // would be read as a host.
    const [rawPath, ...search] = (request.url ?? '/').split('?');
    const queryString = search.join('?');
    const host = String(request.headers['x-forwarded-host'] ?? request.headers.host ?? '');

    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.setHeader('X-Frame-Options', 'SAMEORIGIN');
    response.setHeader('Strict-Transport-Security', 'max-age=63072000');

    const suffix = queryString ? `?${queryString}` : '';
    if (host === 'souqna.net') return redirect(response, `https://www.souqna.net${rawPath}${suffix}`);
    if (rawPath === '/sitemap_index.xml') return redirect(response, '/sitemap.xml');
    if (rawPath === '/index.html' || rawPath === '/home.html') return redirect(response, '/');

    let pathname: string;
    try {
      pathname = decodeURIComponent(rawPath);
    } catch {
      response.statusCode = 400;
      return void response.end('Bad request');
    }

    if (await serveFile(request, response, pathname)) return;

    const query: Query = Object.fromEntries(new URLSearchParams(queryString));
    const match = rewrite(pathname);
    if (match) return run(request, response, match.handler, {...query, ...match.query});

    // Missing assets and files must 404 rather than render a page.
    if (/^\/(assets|\.well-known|api)\/|\.[A-Za-z0-9]+$/.test(pathname)) {
      response.statusCode = 404;
      return void response.end('Not found');
    }
    return run(request, response, page, {...query, path: rawPath.slice(1)});
  };

  return createServer((request, response) => {
    route(request, response).catch((error: Error & {status?: number}) => {
      console.error('request failed', request.url, error.message);
      if (!response.headersSent) response.statusCode = error.status ?? 500;
      response.end();
    });
  });
};
