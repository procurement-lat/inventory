import Anthropic from '@anthropic-ai/sdk'
import { getVendorConfig, buildSearchQuery } from './vendor-config'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export interface ProductDetails {
  name: string
  description: string
  category: string
  specs: string
  link: string
  suggestedSku: string
}

const SEARCH_PROMPT = (
  vendorName: string,
  productName: string,
  productCode: string,
  existingSkus: string[]
) => `You are a product research assistant for an electronics/hardware inventory system.

Task: Find the exact product and return its details.

Product info from invoice:
- Vendor: ${vendorName}
- Product name: ${productName}
- Product code: ${productCode}

Steps:
1. Search the web for this exact product using vendor name, product name, and code
2. Find the official product page (prefer vendor's own site or major distributor)
3. Extract product details

Also generate a SKU following this pattern from existing SKUs:
${existingSkus.slice(0, 10).join(', ')}

Pattern rules:
- All caps, underscore separated
- Format: CATEGORY_BRAND/DESCRIPTOR_SPEC
- Max 20 characters
- Examples: SRV_MTR_55KG, USBC_7in1_MULTI52, RLY_TDK_150A

Return JSON only:
{
  "name": "full product name",
  "description": "1-2 line description",
  "category": "product category",
  "specs": "key specs as comma separated string",
  "link": "direct product URL",
  "suggestedSku": "GENERATED_SKU"
}`

export async function searchProductDetails(
  vendorName: string,
  productName: string,
  productCode: string,
  existingSkus: string[]
): Promise<ProductDetails | null> {
  const vendorConfig = getVendorConfig(vendorName)

  let searchContext = ''
  if (vendorConfig && vendorConfig.searchType === 'part-number' && vendorConfig.searchUrl) {
    const url = buildSearchQuery(vendorConfig, { name: productName, code: productCode, vendorName })
    searchContext = `Direct URL to search: ${url}`
  } else {
    const query = vendorConfig
      ? buildSearchQuery(vendorConfig, { name: productName, code: productCode, vendorName })
      : `${vendorName} ${productName} ${productCode}`
    searchContext = `Search query: "${query}"`
  }

  try {
    const response = await client.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 1024,
      tools: [
        {
          name: 'web_search',
          description: 'Search the web for product information',
          input_schema: {
            type: 'object' as const,
            properties: {
              query: { type: 'string', description: 'Search query' },
            },
            required: ['query'],
          },
        },
      ],
      messages: [
        {
          role: 'user',
          content: SEARCH_PROMPT(vendorName, productName, productCode, existingSkus) +
            `\n\n${searchContext}`,
        },
      ],
    })

    const text = response.content.find((c) => c.type === 'text')?.text ?? ''
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return null

    return JSON.parse(jsonMatch[0]) as ProductDetails
  } catch {
    // Fallback without web search tool
    const response = await client.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: `Based on your knowledge, provide details for this product:
Vendor: ${vendorName}
Product: ${productName}
Code: ${productCode}

${SEARCH_PROMPT(vendorName, productName, productCode, existingSkus)}`,
        },
      ],
    })

    const text = response.content[0].type === 'text' ? response.content[0].text : ''
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) return null

    return JSON.parse(jsonMatch[0]) as ProductDetails
  }
}
