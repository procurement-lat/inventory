// Known electronics/hardware vendors and how to search them
// Add new vendors here as you discover them

export interface VendorConfig {
  names: string[]           // possible names in invoice
  searchType: 'part-number' | 'name-search'
  searchUrl?: string        // for part-number type: URL template with {code}
  searchQuery?: string      // for name-search type: query template with {name} {code} {vendor}
}

export const VENDOR_CONFIGS: VendorConfig[] = [
  {
    names: ['digi-key', 'digikey', 'digi key'],
    searchType: 'part-number',
    searchUrl: 'https://www.digikey.in/en/products/result?keywords={code}',
  },
  {
    names: ['mouser', 'mouser electronics'],
    searchType: 'part-number',
    searchUrl: 'https://www.mouser.in/Search/Refine?Keyword={code}',
  },
  {
    names: ['robu', 'robu.in'],
    searchType: 'name-search',
    searchQuery: 'site:robu.in {name} {code}',
  },
  {
    names: ['robocraze'],
    searchType: 'name-search',
    searchQuery: 'site:robocraze.com {name} {code}',
  },
  {
    names: ['amazon', 'amazon.in', 'amazon india'],
    searchType: 'name-search',
    searchQuery: 'site:amazon.in {vendor} {name} {code}',
  },
  {
    names: ['flipkart'],
    searchType: 'name-search',
    searchQuery: 'site:flipkart.com {name} {code}',
  },
  {
    names: ['portronics'],
    searchType: 'name-search',
    searchQuery: 'portronics {name} {code} official',
  },
  {
    names: ['hitech', 'hitec'],
    searchType: 'name-search',
    searchQuery: 'hitec {name} {code} servo',
  },
]

export function getVendorConfig(vendorName: string): VendorConfig | null {
  const lower = vendorName.toLowerCase()
  return VENDOR_CONFIGS.find((v) =>
    v.names.some((n) => lower.includes(n))
  ) ?? null
}

export function buildSearchQuery(
  vendor: VendorConfig,
  params: { name: string; code: string; vendorName: string }
): string {
  if (vendor.searchType === 'part-number' && vendor.searchUrl) {
    return vendor.searchUrl.replace('{code}', encodeURIComponent(params.code))
  }
  const query = vendor.searchQuery ?? '{vendorName} {name} {code}'
  return query
    .replace('{name}', params.name)
    .replace('{code}', params.code)
    .replace('{vendor}', params.vendorName)
    .replace('{vendorName}', params.vendorName)
}
