import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from 'react-router-dom'
import { getProductById } from '../../api/products.ts'
import { ErrorState } from '../../components/ErrorState/ErrorState.tsx'
import { Loading } from '../../components/Loading/Loading.tsx'
import { formatPrice } from '../../utils/formatPrice.ts'
import styles from './ProductPage.module.css'

export function ProductPage() {
  const { id } = useParams()
  const productQuery = useQuery({
    queryKey: ['products', 'detail', id],
    queryFn: () => getProductById(id ?? ''),
    enabled: id !== undefined,
  })

  return (
    <section className={styles.page}>
      {productQuery.isPending ? (
        <Loading label="Loading product details" />
      ) : productQuery.isError ? (
        <ErrorState
          message={
            productQuery.error instanceof Error
              ? productQuery.error.message
              : 'Unable to load this product. Please try again.'
          }
        />
      ) : (
        <article className={styles.product}>
          <div className={styles.imageFrame}>
            <img src={productQuery.data.imageUrl} alt={productQuery.data.title} />
          </div>
          <div className={styles.details}>
            <p className={styles.category}>{productQuery.data.category}</p>
            <h1>{productQuery.data.title}</h1>
            <p className={styles.rating}>
              Rating {productQuery.data.rating.average.toFixed(1)} / 5
              <span>({productQuery.data.rating.count} ratings)</span>
            </p>
            <p className={styles.price}>{formatPrice(productQuery.data.price)}</p>
            <p className={styles.description}>{productQuery.data.description}</p>
            <Link className={styles.enquireButton} to={`/enquiry/${productQuery.data.id}`}>
              Enquire Now
            </Link>
          </div>
        </article>
      )}
    </section>
  )
}
