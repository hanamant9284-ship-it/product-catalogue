import { useQuery } from '@tanstack/react-query'
import { NavLink, Outlet } from 'react-router-dom'
import { getCategories } from '../../api/products.ts'
import styles from './Layout.module.css'

export function Layout() {
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
  })

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <p className={styles.brand}>Product Catalogue</p>
        <nav className={styles.nav} aria-label="Primary">
          <NavLink
            to="/"
            end
            className={({ isActive }) => (isActive ? styles.active : undefined)}
          >
            Home
          </NavLink>
          <NavLink
            to="/search"
            className={({ isActive }) => (isActive ? styles.active : undefined)}
          >
            Search
          </NavLink>
          <div className={styles.categories} role="group" aria-label="Product categories">
            <span className={styles.categoryLabel}>Categories</span>
            {categoriesQuery.isPending ? (
              <span className={styles.navStatus} role="status">
                Loading
              </span>
            ) : categoriesQuery.isError ? (
              <span className={styles.navStatus} role="status">
                Unavailable
              </span>
            ) : (
              categoriesQuery.data.map((category) => (
                <NavLink
                  key={category}
                  to={`/categories/${encodeURIComponent(category)}`}
                  className={({ isActive }) => (isActive ? styles.active : undefined)}
                >
                  {category}
                </NavLink>
              ))
            )}
          </div>
        </nav>
      </header>
      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  )
}
