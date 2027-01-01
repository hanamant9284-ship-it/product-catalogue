import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { getCategories, getFeaturedProducts } from '../../api/products.ts'
import { ErrorState } from '../../components/ErrorState/ErrorState.tsx'
import { Loading } from '../../components/Loading/Loading.tsx'
import { ProductGrid } from '../../components/ProductGrid/ProductGrid.tsx'
import styles from './HomePage.module.css'

export function HomePage() {
  const featuredQuery = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: getFeaturedProducts,
  })
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
  })

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="home-title">
        <p className={styles.eyebrow}>Thoughtful finds, all in one place</p>
        <h1 id="home-title">Find your next favorite products</h1>
        <p> Explore well-rated pieces, browse by category, or search the catalogue. </p>
        <Link className={styles.searchLink} to="/search">
          Search products
        </Link>
      </section>

      <section aria-labelledby="featured-title" className={styles.section}>
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.eyebrow}>Selected for you</p>
            <h2 id="featured-title">Featured products</h2>
          </div>
          <p>Our current catalogue highlights.</p>
        </div>

        {featuredQuery.isPending ? (
          <Loading label="Loading featured products" />
        ) : featuredQuery.isError ? (
          <ErrorState message="Unable to load featured products. Please try again." />
        ) : featuredQuery.data.length === 0 ? (
          <p className={styles.emptyState} role="status">
            No featured products are available right now.
          </p>
        ) : (
          <ProductGrid products={featuredQuery.data} label="Featured products" />
        )}
      </section>

      <section aria-labelledby="categories-title" className={styles.categorySection}>
        <p className={styles.eyebrow}>Browse the collection</p>
        <h2 id="categories-title">Shop by category</h2>
        {categoriesQuery.isPending ? (
          <Loading label="Loading categories" />
        ) : categoriesQuery.isError ? (
          <ErrorState message="Unable to load categories. Please try again." />
        ) : categoriesQuery.data.length === 0 ? (
          <p className={styles.emptyState} role="status">
            No categories are available right now.
          </p>
        ) : (
          <ul className={styles.categoryList} aria-label="Product categories">
            {categoriesQuery.data.map((category) => (
              <li key={category}>
                <Link to={`/categories/${encodeURIComponent(category)}`}>{category}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
