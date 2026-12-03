import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { getCategoryProducts } from '../../api/products.ts'
import { ErrorState } from '../../components/ErrorState/ErrorState.tsx'
import { Loading } from '../../components/Loading/Loading.tsx'
import { ProductGrid } from '../../components/ProductGrid/ProductGrid.tsx'
import styles from './CategoryPage.module.css'

export function CategoryPage() {
  const { category } = useParams()
  const categoryQuery = useQuery({
    queryKey: ['categories', category, 'products'],
    queryFn: () => getCategoryProducts(category ?? ''),
    enabled: category !== undefined,
  })

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Explore the collection</p>
        <h1>{category ?? 'Category'}</h1>
      </header>

      {categoryQuery.isPending ? (
        <Loading label="Loading category products" />
      ) : categoryQuery.isError ? (
        <ErrorState message="Unable to load this category. Please try again." />
      ) : categoryQuery.data.topRated.length === 0 &&
        categoryQuery.data.others.length === 0 ? (
        <p className={styles.emptyState} role="status">
          No products are available in this category.
        </p>
      ) : (
        <>
          <section aria-labelledby="top-rated-title" className={styles.productSection}>
            <h2 id="top-rated-title">Top rated</h2>
            {categoryQuery.data.topRated.length > 0 ? (
              <ProductGrid
                products={categoryQuery.data.topRated}
                label={`Top rated ${category ?? ''} products`}
              />
            ) : (
              <p className={styles.emptySection}>No top-rated products in this category.</p>
            )}
          </section>

          {categoryQuery.data.others.length > 0 && (
            <section aria-labelledby="other-products-title" className={styles.productSection}>
              <h2 id="other-products-title">More products</h2>
              <ProductGrid
                products={categoryQuery.data.others}
                label={`More ${category ?? ''} products`}
              />
            </section>
          )}
        </>
      )}
    </section>
  )
}
