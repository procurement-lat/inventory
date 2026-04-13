import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export interface ExtractedItem {
  name: string
  code: string        // product/part number from invoice
  qty: number
  unit: string
  notes: string       // any extra info from invoice line
}

export interface ExtractedInvoice {
  vendor: string
  invoiceNumber: string
  date: string
  items: ExtractedItem[]
  rawText: string
}

const EXTRACT_PROMPT = `You are an invoice parser. Extract all line items from this invoice accurately.

Return a JSON object with this exact structure:
{
  "vendor": "vendor/supplier company name",
  "invoiceNumber": "invoice or order number if visible",
  "date": "invoice date if visible, else empty string",
  "items": [
    {
      "name": "product name as written on invoice",
      "code": "product code, part number, model number, or SKU from invoice - empty string if none",
      "qty": numeric quantity as a number,
      "unit": "unit like Nos, box, pcs, set - default to Nos if not specified",
      "notes": "any extra description or specs on the line item"
    }
  ]
}

Rules:
- Extract ONLY what is clearly written. Do not guess or infer.
- If a field is not visible, use empty string or 0 for qty.
- Include every line item, even if qty is 1.
- For qty, return a number only (no units in qty field).
- Return valid JSON only, no explanation.`

export async function extractInvoiceFromImage(
  fileBase64: string,
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' | 'application/pdf'
): Promise<ExtractedInvoice> {
  const isPdf = mimeType === 'application/pdf'

  const response = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: [
          isPdf
            ? {
                type: 'document',
                source: {
                  type: 'base64',
                  media_type: 'application/pdf',
                  data: fileBase64,
                },
              }
            : {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: mimeType,
                  data: fileBase64,
                },
              },
          {
            type: 'text',
            text: EXTRACT_PROMPT,
          },
        ],
      },
    ],
  })

  const text = response.content[0].type === 'text' ? response.content[0].text : ''

  // Extract JSON from response (Claude sometimes wraps in ```json blocks)
  const jsonMatch = text.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('Could not parse invoice data from Claude response')

  const parsed = JSON.parse(jsonMatch[0]) as ExtractedInvoice
  parsed.rawText = text
  return parsed
}

export async function extractInvoiceFromText(text: string): Promise<ExtractedInvoice> {
  const response = await client.messages.create({
    model: 'claude-opus-4-6',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: `${EXTRACT_PROMPT}\n\nInvoice text:\n${text}`,
      },
    ],
  })

  const responseText = response.content[0].type === 'text' ? response.content[0].text : ''
  const jsonMatch = responseText.match(/\{[\s\S]*\}/)
  if (!jsonMatch) throw new Error('Could not parse invoice data from Claude response')

  const parsed = JSON.parse(jsonMatch[0]) as ExtractedInvoice
  parsed.rawText = responseText
  return parsed
}
