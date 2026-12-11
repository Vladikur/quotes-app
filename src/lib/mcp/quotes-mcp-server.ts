import 'server-only'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { searchQuotes } from '../services/quotes-service'
import { detectLanguage, type QuoteLang } from '../utils/detect-language'
import type { ScoredQuote } from '../types'

const MAX_LIMIT = 30

function formatQuote(q: ScoredQuote, lang: QuoteLang): string {
  const text = lang === 'ru' ? q.text_ru : q.text_en
  const author = lang === 'ru' ? q.author_ru : q.author_en
  const source = lang === 'ru' ? q.source_ru : q.source_en
  const comment = lang === 'ru' ? q.robert_comment_ru : q.robert_comment_en

  const lines = [
    `[#${q.id}] «${text}»`,
    `— ${author}${source ? `, ${source}` : ''}`,
  ]
  if (comment) lines.push(`Комментарий: ${comment}`)
  return lines.join('\n')
}

/**
 * Публичный MCP-сервер: только чтение. Создаётся на каждый запрос
 * (stateless-режим), поэтому держать в нём состояние нельзя.
 */
export function createQuotesMcpServer(): McpServer {
  const server = new McpServer({ name: 'quotes', version: '1.0.0' })

  server.registerTool(
    'search_quotes',
    {
      title: 'Search quotes',
      description:
        'Search a bilingual (Russian/English) collection of spiritual and philosophical quotes. ' +
        'By default uses semantic (meaning-based) search, so a topic or paraphrase works. ' +
        'Set strict=true for exact substring match (e.g. a known phrase or author name).',
      inputSchema: {
        query: z
          .string()
          .trim()
          .min(1)
          .describe('What to search for, in Russian or English'),
        strict: z
          .boolean()
          .default(false)
          .describe('Exact substring match instead of semantic search'),
        limit: z.number().int().min(1).max(MAX_LIMIT).default(10),
        lang: z
          .enum(['ru', 'en'])
          .optional()
          .describe(
            'Language of returned quotes; defaults to the language of the query',
          ),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query, strict, limit, lang }) => {
      try {
        const result = await searchQuotes({ search: query, strict, limit })
        const outLang = lang ?? result.lang ?? detectLanguage(query)

        if (result.data.length === 0) {
          return { content: [{ type: 'text', text: 'No quotes found.' }] }
        }

        const header = `Found ${result.count}, showing ${result.data.length}:`
        const body = result.data
          .map((q) => formatQuote(q, outLang))
          .join('\n\n')
        return { content: [{ type: 'text', text: `${header}\n\n${body}` }] }
      } catch (err) {
        console.error('[mcp] search_quotes failed', err)
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: strict
                ? 'Search failed.'
                : 'Semantic search is unavailable right now; try strict=true.',
            },
          ],
        }
      }
    },
  )

  return server
}
