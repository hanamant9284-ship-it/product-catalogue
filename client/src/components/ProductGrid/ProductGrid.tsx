import type { Product } from '../../types/product.ts'
import { ProductCard } from '../ProductCard/ProductCard.tsx'
import styles from './ProductGrid.module.css'

type ProductGridProps = {
  products: Product[]
  label: string
}

export function ProductGrid({ products, label }: ProductGridProps) {
  return (
    <ul className={styles.grid} aria-label={label}>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </ul>
  )
}
