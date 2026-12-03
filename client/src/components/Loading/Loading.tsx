import styles from './Loading.module.css'

type LoadingProps = {
  label?: string
}

export function Loading({ label = 'Loading' }: LoadingProps) {
  return (
    <p className={styles.status} role="status">
      {label}
    </p>
  )
}
