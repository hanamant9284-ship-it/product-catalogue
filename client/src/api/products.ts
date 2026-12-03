import { apiClient } from './client.ts'
import type { EnquiryRequest, EnquiryResponse } from '../types/enquiry.ts'
import type { CategoryProducts, Product } from '../types/product.ts'

class ApiResponseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ApiResponseError'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isProduct(value: unknown): value is Product {
  if (!isRecord(value) || !isRecord(value.rating)) {
    return false
  }

  return (
    typeof value.id === 'number' &&
    Number.isInteger(value.id) &&
    value.id > 0 &&
    typeof value.title === 'string' &&
    typeof value.description === 'string' &&
    typeof value.price === 'number' &&
    Number.isFinite(value.price) &&
    typeof value.category === 'string' &&
    typeof value.imageUrl === 'string' &&
    typeof value.rating.average === 'number' &&
    Number.isFinite(value.rating.average) &&
    typeof value.rating.count === 'number' &&
    Number.isInteger(value.rating.count) &&
    value.rating.count >= 0
  )
}

function parseItems<T>(
  value: unknown,
  isItem: (item: unknown) => item is T,
  errorMessage: string,
): T[] {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    throw new ApiResponseError(errorMessage)
  }

  const items: unknown[] = value.items
  const parsedItems: T[] = []
  for (const item of items) {
    if (!isItem(item)) {
      throw new ApiResponseError(errorMessage)
    }
    parsedItems.push(item)
  }

  return parsedItems
}

function parseProductArray(value: unknown): Product[] {
  if (!Array.isArray(value)) {
    throw new ApiResponseError('The server returned an invalid category response.')
  }

  const items: unknown[] = value
  const products: Product[] = []
  for (const item of items) {
    if (!isProduct(item)) {
      throw new ApiResponseError('The server returned an invalid product response.')
    }
    products.push(item)
  }

  return products
}

function parseCategoryProducts(value: unknown): CategoryProducts {
  if (!isRecord(value)) {
    throw new ApiResponseError('The server returned an invalid category response.')
  }

  return {
    topRated: parseProductArray(value.topRated),
    others: parseProductArray(value.others),
  }
}

export async function getFeaturedProducts(): Promise<Product[]> {
  const response = await apiClient('/products/featured')
  return parseItems<Product>(
    response,
    isProduct,
    'The server returned an invalid product response.',
  )
}

export async function getCategories(): Promise<string[]> {
  const response = await apiClient('/categories')
  return parseItems<string>(
    response,
    (item): item is string => typeof item === 'string',
    'The server returned an invalid categories response.',
  )
}

export async function getCategoryProducts(category: string): Promise<CategoryProducts> {
  const response = await apiClient(
    `/categories/${encodeURIComponent(category)}/products`,
  )
  return parseCategoryProducts(response)
}

export async function searchProducts(
  query: string,
  signal?: AbortSignal,
): Promise<Product[]> {
  const search = new URLSearchParams({ q: query })
  const response = await apiClient(`/products/search?${search}`, { signal })
  return parseItems<Product>(
    response,
    isProduct,
    'The server returned an invalid product response.',
  )
}

export async function getProductById(id: string | number): Promise<Product> {
  const response = await apiClient(`/products/${encodeURIComponent(String(id))}`)
  if (!isProduct(response)) {
    throw new ApiResponseError('The server returned an invalid product response.')
  }
  return response
}

function isEnquiryResponse(value: unknown): value is EnquiryResponse {
  return isRecord(value) && typeof value.message === 'string'
}

export async function submitEnquiry(
  enquiry: EnquiryRequest,
): Promise<EnquiryResponse> {
  const response = await apiClient(
    '/enquiries',
    {
      method: 'POST',
      body: JSON.stringify(enquiry),
    },
    { expectedStatus: 201 },
  )

  if (!isEnquiryResponse(response)) {
    throw new ApiResponseError('The server returned an invalid enquiry response.')
  }
  return response
}
