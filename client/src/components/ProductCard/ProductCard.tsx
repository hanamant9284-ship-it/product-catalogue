import { Link } from 'react-router-dom'
import type { Product } from '../../types/product.ts'
import { formatPrice } from '../../utils/formatPrice.ts'
import styles from './ProductCard.module.css'

type ProductCardProps = {
  product: Product
}

export function ProductCard({ product }: ProductCardProps) {
  return (
    <li className={styles.item}>
      <article className={styles.card}>
        <Link
          to={`/products/${product.id}`}
          className={styles.link}
          aria-label={`View ${product.title}`}
        >
          <div className={styles.imageFrame}>
            <img src={product.imageUrl} alt={product.title} loading="lazy" />
          </div>
          <div className={styles.content}>
            <p className={styles.category}>{product.category}</p>
            <h3>{product.title}</h3>
            <p className={styles.price}>{formatPrice(product.price)}</p>
            <p className={styles.rating} aria-label={`${product.rating.average} out of 5 stars`}>
              Rating {product.rating.average.toFixed(1)} / 5
              <span>({product.rating.count} ratings)</span>
            </p>
          </div>
        </Link>
      </article>
    </li>
  )
}
