import {describe, expect, it, vi} from 'vitest';
import {registerWebMcpTools} from '../../src/lib/webmcp.js';
import {sendPage, type Res} from '../seo/http.js';
import {prefersMarkdown} from '../seo/markdown.js';
import {handleMcp} from '../seo/mcp.js';
import {resolveRoute} from '../seo/pages.js';
import {fakeBackend, makeProduct, NOW} from './fixtures.js';

const backend = fakeBackend([makeProduct({n: 1})]);
const shell = '<html lang="ar" dir="rtl"><head><title>x</title></head><body><div id="root"></div></body></html>';

const send = async (accept: string) => {
  const headers: Record<string, string> = {};
  let body = '';
  const res: Res = {
    status: () => res,
    setHeader: (name, value) => ((headers[name] = value), res),
    send: value => void (body = value),
    json: () => {},
    redirect: () => {},
  };
  sendPage(res, shell, await resolveRoute(backend, {path: '/', query: {}, now: NOW}), accept);
  return {headers, body};
};

const call = (method: string, params?: object) => handleMcp(backend, {jsonrpc: '2.0', id: 1, method, params}) as Promise<any>;

describe('markdown negotiation', () => {
  it('serves Markdown only when asked, and always advertises it', async () => {
    const markdown = await send('text/markdown');
    expect(markdown.headers['Content-Type']).toMatch(/^text\/markdown/);
    expect(markdown.body).toContain('# سوقنا');
    expect(markdown.body).toContain('](https://www.souqna.net/about.html)');
    expect(markdown.body).not.toContain('<a ');
    // one bullet per line, card links unbroken
    expect(markdown.body).not.toMatch(/\) - \[|^-$/m);
    expect(markdown.body).toMatch(/^- \[!\[[^\n]*\]\(https:\/\/www\.souqna\.net\/listing\/[^\n]*\)$/m);

    const html = await send('text/html,application/xhtml+xml,*/*;q=0.8');
    expect(html.headers['Content-Type']).toMatch(/^text\/html/);
    expect(html.headers.Vary).toBe('Accept');
    expect(html.headers.Link).toContain('/llms.txt>; rel="describedby"');
    for (const type of ['FAQPage', 'Service', 'MobileApplication', 'ItemList']) expect(html.body).toContain(`"@type":"${type}"`);
  });

  it('respects q values', () => {
    expect(prefersMarkdown('text/html, text/markdown;q=0.5')).toBe(false);
    expect(prefersMarkdown('text/markdown;q=0')).toBe(false);
    expect(prefersMarkdown('*/*')).toBe(false);
  });
});

describe('MCP server', () => {
  it('initializes, lists tools and ignores notifications', async () => {
    expect((await call('initialize', {protocolVersion: '2025-03-26'})).result.protocolVersion).toBe('2025-03-26');
    expect((await call('tools/list')).result.tools.map((tool: any) => tool.name)).toContain('search_listings');
    expect(await handleMcp(backend, {jsonrpc: '2.0', method: 'notifications/initialized'})).toBeNull();
  });

  it('returns listings without seller phone numbers', async () => {
    const text = (await call('tools/call', {name: 'search_listings', arguments: {}})).result.content[0].text;
    expect(JSON.parse(text).listings).toHaveLength(1);
    expect(text).not.toContain('0991236');
  });

  it('reports bad input as a tool error', async () => {
    expect((await call('tools/call', {name: 'get_listing', arguments: {id: '../x'}})).result.isError).toBe(true);
    expect((await call('nope')).error.code).toBe(-32601);
  });
});

describe('WebMCP', () => {
  it('registers every tool with a schema and an execute callback', () => {
    const registerTool = vi.fn();
    vi.stubGlobal('navigator', {modelContext: {registerTool}});
    registerWebMcpTools(backend);
    expect(registerTool).toHaveBeenCalledTimes(3);
    for (const [tool] of registerTool.mock.calls) {
      expect(tool).toMatchObject({name: expect.any(String), description: expect.any(String), inputSchema: {type: 'object'}});
      expect(tool.execute).toBeTypeOf('function');
    }
    vi.unstubAllGlobals();
  });
});
