import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from './router.tsx'
import { ErrorState } from './components/ErrorState/ErrorState.tsx'
import { Loading } from './components/Loading/Loading.tsx'
import { ApiError } from './api/client.ts'
import type { EnquiryRequest, EnquiryResponse } from './types/enquiry.ts'
import type { CategoryProducts, Product } from './types/product.ts'

const apiMocks = vi.hoisted(() => ({
  getFeaturedProducts: vi.fn(),
  getCategories: vi.fn(),
  getCategoryProducts: vi.fn(),
  searchProducts: vi.fn(),
  getProductById: vi.fn(),
  submitEnquiry: vi.fn(),
}))

vi.mock('./api/products.ts', () => apiMocks)

const featuredProduct: Product = {
  id: 1,
  title: 'Featured lamp',
  description: 'A warm light for a quiet evening.',
  price: 24.5,
  category: 'home',
  imageUrl: 'https://example.com/lamp.png',
  rating: { average: 4.7, count: 18 },
}

const secondProduct: Product = {
  ...featuredProduct,
  id: 2,
  title: 'Desk lamp',
  description: 'A practical light for a desk.',
}

function renderRoute(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(routes, { initialEntries: [path] })

  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  apiMocks.getFeaturedProducts.mockResolvedValue([])
  apiMocks.getCategories.mockResolvedValue([])
  apiMocks.getCategoryProducts.mockResolvedValue({ topRated: [], others: [] })
  apiMocks.searchProducts.mockResolvedValue([])
  apiMocks.getProductById.mockResolvedValue(featuredProduct)
  apiMocks.submitEnquiry.mockResolvedValue({
    message: 'Your enquiry has been submitted successfully.',
  })
})

afterEach(cleanup)

describe('catalogue pages', () => {
  it('renders featured products and category navigation on the home page', async () => {
    apiMocks.getFeaturedProducts.mockResolvedValue([featuredProduct])
    apiMocks.getCategories.mockResolvedValue(['home', 'electronics'])
    renderRoute('/')

    expect(await screen.findByRole('heading', { name: 'Featured products' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Featured lamp' })).toBeInTheDocument()
    expect(screen.getByText('$24.50')).toBeInTheDocument()
    expect(
      within(screen.getByRole('group', { name: 'Product categories' })).getByRole('link', {
        name: 'home',
      }),
    ).toHaveAttribute(
      'href',
      '/categories/home',
    )
    expect(screen.getByRole('link', { name: 'View Featured lamp' })).toHaveAttribute(
      'href',
      '/products/1',
    )
  })

  it('renders top-rated and other products on the category page', async () => {
    const categoryProducts: CategoryProducts = {
      topRated: [featuredProduct],
      others: [secondProduct],
    }
    apiMocks.getCategoryProducts.mockResolvedValue(categoryProducts)
    renderRoute('/categories/home')

    expect(await screen.findByRole('heading', { name: 'Top rated' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'More products' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Featured lamp' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Desk lamp' })).toBeInTheDocument()
    expect(apiMocks.getCategoryProducts).toHaveBeenCalledWith('home')
  })

  it('searches after typing and renders matching products', async () => {
    apiMocks.searchProducts.mockResolvedValue([secondProduct])
    renderRoute('/search')

    expect(apiMocks.searchProducts).not.toHaveBeenCalled()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), {
      target: { value: 'desk' },
    })

    expect(await screen.findByRole('heading', { name: 'Desk lamp' })).toBeInTheDocument()
    expect(apiMocks.searchProducts.mock.calls[0]?.[0]).toBe('desk')
  })

  it('shows an empty state when search returns no matches', async () => {
    renderRoute('/search')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), {
      target: { value: 'no such product' },
    })

    expect(await screen.findByText('No products match “no such product”.')).toBeInTheDocument()
    expect(apiMocks.searchProducts.mock.calls[0]?.[0]).toBe('no such product')
  })

  it('passes the query signal to search and aborts when leaving the route', async () => {
    let searchSignal: AbortSignal | undefined
    apiMocks.searchProducts.mockImplementation(
      (_query: string, signal: AbortSignal) =>
        new Promise((_resolve, reject) => {
          searchSignal = signal
          signal.addEventListener(
            'abort',
            () => reject(new DOMException('The request was aborted.', 'AbortError')),
            { once: true },
          )
        }),
    )
    const { unmount } = renderRoute('/search')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), {
      target: { value: 'desk' },
    })

    expect(await screen.findByText('Searching products')).toBeInTheDocument()
    expect(searchSignal).toBeInstanceOf(AbortSignal)
    unmount()
    expect(searchSignal?.aborted).toBe(true)
  })

  it('does not present an AbortError as an ordinary search failure', async () => {
    apiMocks.searchProducts.mockRejectedValue(
      new DOMException('The request was aborted.', 'AbortError'),
    )
    renderRoute('/search')
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search products' }), {
      target: { value: 'desk' },
    })

    expect(
      await screen.findByText('Search was cancelled. Enter a new search term to try again.'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('renders product details and links to the product enquiry placeholder', async () => {
    renderRoute('/products/1')

    expect(await screen.findByRole('heading', { name: 'Featured lamp' })).toBeInTheDocument()
    expect(screen.getByText('A warm light for a quiet evening.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Featured lamp' })).toHaveAttribute(
      'src',
      featuredProduct.imageUrl,
    )
    expect(screen.getByRole('link', { name: 'Enquire Now' })).toHaveAttribute(
      'href',
      '/enquiry/1',
    )
  })

  it('navigates from a product card to product details', async () => {
    apiMocks.getFeaturedProducts.mockResolvedValue([featuredProduct])
    renderRoute('/')

    fireEvent.click(await screen.findByRole('link', { name: 'View Featured lamp' }))

    expect(await screen.findByRole('link', { name: 'Enquire Now' })).toHaveAttribute(
      'href',
      '/enquiry/1',
    )
    expect(apiMocks.getProductById).toHaveBeenCalledWith('1')
  })

  it('shows loading and error states for featured products', async () => {
    let resolveFeatured!: (products: Product[]) => void
    apiMocks.getFeaturedProducts.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFeatured = resolve
        }),
    )
    const { unmount } = renderRoute('/')
    expect(await screen.findByText('Loading featured products')).toBeInTheDocument()
    await act(async () => resolveFeatured([featuredProduct]))
    expect(await screen.findByRole('heading', { name: 'Featured lamp' })).toBeInTheDocument()
    unmount()

    apiMocks.getFeaturedProducts.mockRejectedValue(new Error('request failed'))
    renderRoute('/')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to load featured products. Please try again.',
    )
  })
})

describe('enquiry form', () => {
  function fillValidEnquiry(message = 'I am interested in this product.') {
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Customer Name' },
    })
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'customer@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Phone (optional)'), {
      target: { value: '9876543210' },
    })
    fireEvent.change(screen.getByLabelText('Message'), {
      target: { value: message },
    })
  }

  it('renders the product summary and accessible enquiry fields', async () => {
    renderRoute('/enquiry/1')

    expect(await screen.findByRole('heading', { name: 'Featured lamp' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Featured lamp' })).toHaveAttribute(
      'src',
      featuredProduct.imageUrl,
    )
    expect(screen.getByText('$24.50')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toBeRequired()
    expect(screen.getByLabelText('Email')).toBeRequired()
    expect(screen.getByLabelText('Phone (optional)')).not.toBeRequired()
    expect(screen.getByLabelText('Message')).toBeRequired()
  })

  it('shows required-field validation without sending a request', async () => {
    renderRoute('/enquiry/1')
    const form = await screen.findByRole('form', { name: 'Product enquiry form' })
    fireEvent.submit(form)

    expect(await screen.findByText('Name is required.')).toBeInTheDocument()
    expect(screen.getByText('Email is required.')).toBeInTheDocument()
    expect(screen.getByText('Message is required.')).toBeInTheDocument()
    expect(apiMocks.submitEnquiry).not.toHaveBeenCalled()
  })

  it('validates email format', async () => {
    renderRoute('/enquiry/1')
    await screen.findByRole('form', { name: 'Product enquiry form' })
    fillValidEnquiry()
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'not-an-email' },
    })
    fireEvent.submit(await screen.findByRole('form', { name: 'Product enquiry form' }))

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument()
    expect(apiMocks.submitEnquiry).not.toHaveBeenCalled()
  })

  it('validates the minimum message length', async () => {
    renderRoute('/enquiry/1')
    await screen.findByRole('form', { name: 'Product enquiry form' })
    fillValidEnquiry('Too short')
    fireEvent.submit(await screen.findByRole('form', { name: 'Product enquiry form' }))

    expect(await screen.findByText('Message must be at least 10 characters.')).toBeInTheDocument()
    expect(apiMocks.submitEnquiry).not.toHaveBeenCalled()
  })

  it('validates maximum field lengths and the message upper bound', async () => {
    renderRoute('/enquiry/1')
    await screen.findByRole('form', { name: 'Product enquiry form' })
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'n'.repeat(101) },
    })
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: `${'e'.repeat(243)}@example.com` },
    })
    fireEvent.change(screen.getByLabelText('Phone (optional)'), {
      target: { value: '1'.repeat(31) },
    })
    fireEvent.change(screen.getByLabelText('Message'), {
      target: { value: 'm'.repeat(2001) },
    })
    fireEvent.submit(screen.getByRole('form', { name: 'Product enquiry form' }))

    expect(await screen.findByText('Name must be 100 characters or fewer.')).toBeInTheDocument()
    expect(screen.getByText('Email must be 254 characters or fewer.')).toBeInTheDocument()
    expect(screen.getByText('Phone must be 30 characters or fewer.')).toBeInTheDocument()
    expect(screen.getByText('Message must be 2000 characters or fewer.')).toBeInTheDocument()
    expect(apiMocks.submitEnquiry).not.toHaveBeenCalled()
  })

  it('trims fields, includes product ID and navigates only after success', async () => {
    let resolveSubmission!: (response: EnquiryResponse) => void
    apiMocks.submitEnquiry.mockImplementation(
      (_request: EnquiryRequest) =>
        new Promise((resolve) => {
          resolveSubmission = resolve
        }),
    )
    renderRoute('/enquiry/1')
    await screen.findByRole('heading', { name: 'Featured lamp' })
    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: '  Customer Name  ' },
    })
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: ' customer@example.com ' },
    })
    fireEvent.change(screen.getByLabelText('Phone (optional)'), {
      target: { value: ' 9876543210 ' },
    })
    fireEvent.change(screen.getByLabelText('Message'), {
      target: { value: ' I am interested in this product. ' },
    })
    const form = screen.getByRole('form', { name: 'Product enquiry form' })
    fireEvent.submit(form)
    fireEvent.submit(form)

    expect(await screen.findByText('Submitting your enquiry...')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Submitting...' })).toBeDisabled()
    expect(screen.queryByRole('heading', { name: 'Thank you' })).not.toBeInTheDocument()
    expect(apiMocks.submitEnquiry).toHaveBeenCalledTimes(1)
    expect(apiMocks.submitEnquiry.mock.calls[0]?.[0]).toEqual({
      productId: 1,
      name: 'Customer Name',
      email: 'customer@example.com',
      phone: '9876543210',
      message: 'I am interested in this product.',
    })

    await act(async () => {
      resolveSubmission({ message: 'Your enquiry has been submitted successfully.' })
    })

    expect(await screen.findByRole('heading', { name: 'Thank you' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Return to the catalogue' })).toHaveAttribute(
      'href',
      '/',
    )
  })

  it('shows backend validation details and keeps entered values', async () => {
    apiMocks.submitEnquiry.mockRejectedValue(
      new ApiError(400, 'VALIDATION_ERROR', 'Invalid request', [
        { path: ['email'], message: 'Email is invalid.' },
      ]),
    )
    renderRoute('/enquiry/1')
    await screen.findByRole('heading', { name: 'Featured lamp' })
    fillValidEnquiry()
    fireEvent.submit(screen.getByRole('form', { name: 'Product enquiry form' }))

    expect(await screen.findByText('Email is invalid.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Customer Name')
    expect(screen.queryByRole('heading', { name: 'Thank you' })).not.toBeInTheDocument()
  })

  it('shows a safe delivery failure and keeps the form on the page', async () => {
    apiMocks.submitEnquiry.mockRejectedValue(
      new ApiError(502, 'EMAIL_FAILED', 'Sensitive provider diagnostic'),
    )
    renderRoute('/enquiry/1')
    await screen.findByRole('heading', { name: 'Featured lamp' })
    fillValidEnquiry()
    fireEvent.submit(screen.getByRole('form', { name: 'Product enquiry form' }))

    expect(
      await screen.findByRole('alert'),
    ).toHaveTextContent('We could not deliver your enquiry. Please try again.')
    expect(screen.queryByText('Sensitive provider diagnostic')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Customer Name')
    expect(screen.queryByRole('heading', { name: 'Thank you' })).not.toBeInTheDocument()
  })

  it('shows a product-not-found error instead of the enquiry form', async () => {
    apiMocks.getProductById.mockRejectedValue(
      new ApiError(404, 'NOT_FOUND', 'Product not found'),
    )
    renderRoute('/enquiry/404')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This product could not be found.',
    )
    expect(screen.queryByRole('form', { name: 'Product enquiry form' })).not.toBeInTheDocument()
  })
})

describe('status components', () => {
  it('renders a loading status', () => {
    render(<Loading label="Loading products" />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading products')
  })

  it('renders an error message', () => {
    render(<ErrorState message="Something went wrong" />)
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
  })
})
