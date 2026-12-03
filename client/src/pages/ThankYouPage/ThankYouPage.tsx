import { Link } from 'react-router-dom'
import styles from './ThankYouPage.module.css'

export function ThankYouPage() {
  return (
    <section className={styles.page}>
      <h1>Thank you</h1>
      <p>Your enquiry has been submitted successfully.</p>
      <Link to="/">Return to the catalogue</Link>
    </section>
  )
}
