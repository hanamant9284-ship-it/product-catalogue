import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { searchProducts } from '../../api/products.ts'
import { ErrorState } from '../../components/ErrorState/ErrorState.tsx'
import { Loading } from '../../components/Loading/Loading.tsx'
import { ProductGrid } from '../../components/ProductGrid/ProductGrid.tsx'
import styles from './SearchPage.module.css'

export function SearchPage() {
  const [searchText, setSearchText] = useState('')
  const normalizedSearch = searchText.trim()
  const debouncedSearch = useDebouncedValue(normalizedSearch, 300)
  const searchQuery = useQuery({
    queryKey: ['products', 'search', debouncedSearch],
    queryFn: ({ signal }) => searchProducts(debouncedSearch, signal),
    enabled: debouncedSearch.length > 0,
  })

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Find what you are looking for</p>
        <h1>Search the catalogue</h1>
      </header>

      <label className={styles.searchLabel} htmlFor="product-search">
        Search products
      </label>
      <input
        id="product-search"
        className={styles.searchInput}
        type="search"
        value={searchText}
        onChange={(event) => setSearchText(event.target.value)}
        placeholder="Try a title or description"
        autoComplete="off"
      />

      {normalizedSearch.length === 0 ? (
        <p className={styles.status} role="status">
          Enter a search term to find matching products.
        </p>
      ) : normalizedSearch !== debouncedSearch ? (
        <Loading label="Waiting to search" />
      ) : searchQuery.isPending ? (
        <Loading label="Searching products" />
      ) : searchQuery.isError ? (
        isAbortError(searchQuery.error) ? (
          <p className={styles.status} role="status">
            Search was cancelled. Enter a new search term to try again.
          </p>
        ) : (
          <ErrorState message="Unable to search products. Please try again." />
        )
      ) : searchQuery.data.length === 0 ? (
        <p className={styles.status} role="status">
          No products match “{debouncedSearch}”.
        </p>
      ) : (
        <ProductGrid products={searchQuery.data} label="Search results" />
      )}
    </section>
  )
}

function useDebouncedValue(value: string, delayMs: number): string {
  const [debouncedValue, setDebouncedValue] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedValue(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])

  return debouncedValue
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    error.name === 'AbortError'
  )
}
