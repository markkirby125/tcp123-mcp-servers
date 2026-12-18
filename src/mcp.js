// Minimal stateless MCP server over Streamable HTTP (JSON responses, no SSE).
// Spec: https://modelcontextprotocol.io/specification (2025-03-26 onwards).

const SUPPORTED = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, GET, OPTIONS, DELETE',
  'access-control-allow-headers': 'content-type, accept, authorization, mcp-protocol-version, mcp-session-id, last-event-id',
  'access-control-expose-headers': 'mcp-session-id, mcp-protocol-version',
  'access-control-max-age': '86400',
};

const json = (body, status = 200, extra = {}) => new Response(body === null ? null : JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...CORS, ...extra },
});

const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

// server = { info, instructions, tools: [{ name, title, description, inputSchema, annotations, run(args) -> { text, data } }] }
export async function handleMcp(request, server) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method === 'GET') {
    return new Response(`This is the ${server.info.title} MCP server. Connect an MCP client to this address over Streamable HTTP (POST). Set-up instructions: ${server.info.websiteUrl}\n`, {
      status: 405, headers: { 'content-type': 'text/plain; charset=utf-8', allow: 'POST, OPTIONS', ...CORS },
    });
  }
  if (request.method === 'DELETE') return new Response(null, { status: 405, headers: { allow: 'POST, OPTIONS', ...CORS } });
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST, OPTIONS', ...CORS } });

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json(rpcError(null, -32700, 'Parse error: the body must be JSON-RPC 2.0'), 400);
  }

  const batch = Array.isArray(payload);
  const messages = batch ? payload : [payload];
  if (!messages.length) return json(rpcError(null, -32600, 'Invalid request: empty batch'), 400);

  const responses = [];
  for (const msg of messages) {
    const res = await handleMessage(msg, server);
    if (res) responses.push(res);
  }
  if (!responses.length) return new Response(null, { status: 202, headers: CORS });
  return json(batch ? responses : responses[0]);
}

async function handleMessage(msg, server) {
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
    // Responses from the client (to server requests we never send) are ignored.
    if (msg && msg.jsonrpc === '2.0' && ('result' in msg || 'error' in msg)) return null;
    return rpcError(msg && msg.id, -32600, 'Invalid request');
  }
  const isNotification = !('id' in msg);
  const { id, method, params = {} } = msg;

  if (isNotification) return null; // notifications/initialized, notifications/cancelled, ...

  try {
    switch (method) {
      case 'initialize': {
        const asked = params.protocolVersion;
        return {
          jsonrpc: '2.0', id,
          result: {
            protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
            capabilities: { tools: { listChanged: false } },
            serverInfo: server.info,
            instructions: server.instructions,
          },
        };
      }
      case 'ping':
        return { jsonrpc: '2.0', id, result: {} };
      case 'tools/list':
        return {
          jsonrpc: '2.0', id,
          result: {
            tools: server.tools.map(({ name, title, description, inputSchema, annotations }) => ({ name, title, description, inputSchema, annotations })),
          },
        };
      case 'tools/call': {
        const tool = server.tools.find((t) => t.name === params.name);
        if (!tool) return rpcError(id, -32602, `Unknown tool: ${params.name}`);
        try {
          const { text, data } = await tool.run(params.arguments || {});
          return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text }], structuredContent: data, isError: false } };
        } catch (err) {
          const message = String((err && err.message) || err);
          return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: message }], isError: true } };
        }
      }
      case 'resources/list':
        return { jsonrpc: '2.0', id, result: { resources: [] } };
      case 'prompts/list':
        return { jsonrpc: '2.0', id, result: { prompts: [] } };
      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (err) {
    return rpcError(id, -32603, `Internal error: ${String((err && err.message) || err)}`);
  }
}
