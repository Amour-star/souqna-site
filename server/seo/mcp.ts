import {AGENT_TOOLS} from '../../src/lib/agentTools.js';
import {runAgentTool} from './agentData.js';
import type {Backend} from './backend.js';

/**
 * A stateless MCP server (Streamable HTTP, JSON responses only) exposing the
 * public marketplace tools. Keep public/.well-known/mcp/server-card.json in step.
 */
export const MCP_SERVER_INFO = {name: 'souqna', title: 'Souqna – سوقنا', version: '1.0.0'};
export const MCP_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

interface RpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const reply = (id: RpcRequest['id'], result: unknown) => ({jsonrpc: '2.0', id: id ?? null, result});
export const rpcError = (id: RpcRequest['id'], code: number, message: string) => ({jsonrpc: '2.0', id: id ?? null, error: {code, message}});

/** Returns the response message, or null for a notification (HTTP 202). */
export const handleMcp = async (backend: Backend, message: unknown): Promise<object | null> => {
  const request = message as RpcRequest | null;
  if (!request || typeof request !== 'object' || request.jsonrpc !== '2.0' || typeof request.method !== 'string') {
    return rpcError(null, -32600, 'Invalid request');
  }
  const {id, method, params = {}} = request;
  if (id === undefined) return null;

  if (method === 'initialize') {
    const asked = String(params.protocolVersion ?? '');
    return reply(id, {
      protocolVersion: MCP_PROTOCOL_VERSIONS.includes(asked) ? asked : MCP_PROTOCOL_VERSIONS[0],
      capabilities: {tools: {}},
      serverInfo: MCP_SERVER_INFO,
    });
  }
  if (method === 'ping') return reply(id, {});
  if (method === 'tools/list') return reply(id, {tools: AGENT_TOOLS});
  if (method === 'tools/call') {
    const tool = AGENT_TOOLS.find(entry => entry.name === params.name);
    if (!tool) return rpcError(id, -32602, 'Unknown tool');
    try {
      const data = await runAgentTool(backend, tool.name, (params.arguments ?? {}) as Record<string, unknown>);
      return reply(id, {content: [{type: 'text', text: JSON.stringify(data)}]});
    } catch (error) {
      return reply(id, {content: [{type: 'text', text: (error as Error).message}], isError: true});
    }
  }
  return rpcError(id, -32601, 'Method not found');
};
