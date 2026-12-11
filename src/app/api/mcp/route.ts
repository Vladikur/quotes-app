import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { createQuotesMcpServer } from '@/lib/mcp/quotes-mcp-server'

// Stateless MCP (Streamable HTTP): новый сервер и транспорт на каждый запрос.
export async function POST(request: Request) {
  const server = createQuotesMcpServer()
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })

  await server.connect(transport)
  try {
    return await transport.handleRequest(request)
  } finally {
    await server.close()
  }
}

// Без сессий нет ни SSE-стрима, ни завершения сессии.
function methodNotAllowed() {
  return Response.json(
    {
      jsonrpc: '2.0',
      error: { code: -32000, message: 'Method not allowed.' },
      id: null,
    },
    { status: 405, headers: { Allow: 'POST' } },
  )
}

export const GET = methodNotAllowed
export const DELETE = methodNotAllowed
