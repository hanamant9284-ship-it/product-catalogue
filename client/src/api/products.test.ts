import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getCategoryProducts,
  getFeaturedProducts,
  getProductById,
  searchProducts,
  submitEnquiry,
} from './products.ts'
import type { EnquiryRequest } from '../types/enquiry.ts'
import type { Product } from '../types/product.ts'

const product: Product = {
  id: 1,
  title: 'Featured lamp',
  description: 'A warm light for a quiet evening.',
  price: 24.5,
  category: 'home',
  imageUrl: 'https://example.com/lamp.png',
  rating: { average: 4.7, count: 18 },
}

const fetchMock = vi.fn<typeof fetch>()

function respondWith(body: unknown, status = 200): void {
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('product API response validation', () => {
  it('accepts a valid product response', async () => {
    respondWith({ items: [product] })

    await expect(getFeaturedProducts()).resolves.toEqual([product])
  })

  it('rejects an invalid top-level product response shape', async () => {
    respondWith({ products: [product] })

    await expect(getFeaturedProducts()).rejects.toThrow(
      'The server returned an invalid product response.',
    )
  })

  it('rejects a product missing a required field', async () => {
    const { description: _description, ...missingDescription } = product
    respondWith({ items: [missingDescription] })

    await expect(searchProducts('lamp')).rejects.toThrow(
      'The server returned an invalid product response.',
    )
  })

  it('rejects an invalid rating structure in category products', async () => {
    respondWith({
      topRated: [{ ...product, rating: { average: 'high', count: 18 } }],
      others: [],
    })

    await expect(getCategoryProducts('home')).rejects.toThrow(
      'The server returned an invalid product response.',
    )
  })

  it('validates product details as well as product lists', async () => {
    respondWith({ ...product, rating: null })

    await expect(getProductById(1)).rejects.toThrow(
      'The server returned an invalid product response.',
    )
  })

  it('passes the search AbortSignal through to fetch without swallowing cancellation', async () => {
    const controller = new AbortController()
    fetchMock.mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener(
            'abort',
            () => reject(new DOMException('The request was aborted.', 'AbortError')),
            { once: true },
          )
        }),
    )

    const search = searchProducts('blue lamp', controller.signal)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/products/search?q=blue+lamp',
      expect.objectContaining({ signal: controller.signal }),
    )
    const searchHeaders = fetchMock.mock.calls[0]?.[1]?.headers
    expect(searchHeaders).toBeInstanceOf(Headers)
    expect(new Headers(searchHeaders).get('ngrok-skip-browser-warning')).toBe('true')

    controller.abort()
    await expect(search).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('posts the typed enquiry request and accepts only HTTP 201', async () => {
    const enquiry: EnquiryRequest = {
      productId: 1,
      name: 'Customer Name',
      email: 'customer@example.com',
      message: 'I am interested in this product.',
    }
    respondWith({ message: 'Your enquiry has been submitted successfully.' }, 201)

    await expect(submitEnquiry(enquiry)).resolves.toEqual({
      message: 'Your enquiry has been submitted successfully.',
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/enquiries',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(enquiry),
        headers: expect.any(Headers),
      }),
    )
  })

  it('rejects a successful non-201 enquiry response', async () => {
    respondWith({ message: 'Unexpected success status.' }, 200)

    await expect(
      submitEnquiry({
        productId: 1,
        name: 'Customer Name',
        email: 'customer@example.com',
        message: 'I am interested in this product.',
      }),
    ).rejects.toMatchObject({
      code: 'UNEXPECTED_STATUS',
      status: 200,
    })
  })
})
