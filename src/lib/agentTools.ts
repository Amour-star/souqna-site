/**
 * Read-only marketplace tools offered to AI agents. The same definitions back
 * the MCP server (server/seo/mcp.ts) and WebMCP in the browser (webmcp.ts).
 */
export const AGENT_TOOLS = [
  {
    name: 'search_listings',
    description: 'Search public classified ads on Souqna, the Syrian marketplace. Returns newest first.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {type: 'string', description: 'Words in the listing title, usually Arabic.'},
        categoryID: {type: 'string', description: 'Category id from list_categories.'},
        page: {type: 'integer', minimum: 1, maximum: 1000, description: '1-based page number.'},
      },
    },
  },
  {
    name: 'get_listing',
    description: 'Get one public Souqna listing by its id.',
    inputSchema: {type: 'object', properties: {id: {type: 'string', description: 'Listing id (UUID).'}}, required: ['id']},
  },
  {
    name: 'list_categories',
    description: 'List the marketplace categories and their ids.',
    inputSchema: {type: 'object', properties: {}},
  },
] as const;

export type AgentToolName = (typeof AGENT_TOOLS)[number]['name'];

export const AGENT_PAGE_SIZE = 20;
