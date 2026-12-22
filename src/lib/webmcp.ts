import {runAgentTool} from '../../server/seo/agentData';
import type {Backend} from '../../server/seo/backend';
import {AGENT_TOOLS} from './agentTools';
import {API_BASE_URL} from './config';

/** Registers the read-only marketplace tools with in-browser agents (WebMCP). */
interface ModelContext {
  registerTool(tool: {
    name: string;
    description: string;
    inputSchema: object;
    annotations?: {readOnlyHint?: boolean};
    execute(args: Record<string, unknown>): Promise<unknown>;
  }): unknown;
}

const getJson = async (path: string, init?: RequestInit) => {
  const response = await fetch(`${API_BASE_URL}/${path}`, init);
  if (!response.ok) throw new Error(`Souqna API HTTP ${response.status}`);
  return response.json();
};

const published = (items: {status?: number | string}[] = []) => items.filter(item => Number(item.status) === 1);

const browserBackend: Backend = {
  categories: async () => published((await getJson('viewCategories')).data) as never,
  subCategories: async () => published((await getJson('viewSubCategories')).data) as never,
  async search(filters, pageNo, pageSize) {
    const payload = await getJson('showProductsWithoutAuth', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', pageNo: String(pageNo), recordsPerPage: String(pageSize)},
      body: JSON.stringify(filters),
    });
    return {items: payload.data ?? [], total: Number(payload.totalRecords) || 0};
  },
  async detail(id) {
    const payload = await getJson(`productDetails/${encodeURIComponent(id)}`);
    return payload?.success && payload.data ? {kind: 'ok', product: payload.data} : {kind: 'missing'};
  },
};

export const registerWebMcpTools = (backend: Backend = browserBackend): void => {
  // `document.modelContext` is the newer location; `navigator.modelContext` the original one.
  const context =
    (navigator as Navigator & {modelContext?: ModelContext}).modelContext ??
    (document as Document & {modelContext?: ModelContext}).modelContext;
  if (!context?.registerTool) return;

  for (const tool of AGENT_TOOLS) {
    const report = (error: unknown) => console.warn(`WebMCP: could not register ${tool.name}`, error);
    try {
      void Promise.resolve(
        context.registerTool({
          ...tool,
          annotations: {readOnlyHint: true},
          execute: async args => ({content: [{type: 'text', text: JSON.stringify(await runAgentTool(backend, tool.name, args ?? {}))}]}),
        }),
      ).catch(report);
    } catch (error) {
      report(error);
    }
  }
};
