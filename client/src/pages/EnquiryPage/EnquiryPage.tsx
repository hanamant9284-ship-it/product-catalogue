import { useMutation, useQuery } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getProductById, submitEnquiry } from '../../api/products.ts'
import { ApiError } from '../../api/client.ts'
import { ErrorState } from '../../components/ErrorState/ErrorState.tsx'
import { Loading } from '../../components/Loading/Loading.tsx'
import type { EnquiryRequest } from '../../types/enquiry.ts'
import { formatPrice } from '../../utils/formatPrice.ts'
import styles from './EnquiryPage.module.css'

type EnquiryFormValues = {
  name: string
  email: string
  phone: string
  message: string
}

type EnquiryField = keyof EnquiryFormValues
type FieldErrors = Partial<Record<EnquiryField, string>>

const initialValues: EnquiryFormValues = {
  name: '',
  email: '',
  phone: '',
  message: '',
}

export function EnquiryPage() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const submissionLock = useRef(false)
  const [values, setValues] = useState(initialValues)
  const [validationErrors, setValidationErrors] = useState<FieldErrors>({})
  const numericProductId =
    productId !== undefined && /^[1-9]\d*$/.test(productId) ? Number(productId) : null
  const validProductId =
    numericProductId !== null && Number.isSafeInteger(numericProductId)

  const productQuery = useQuery({
    queryKey: ['products', 'detail', productId],
    queryFn: () => getProductById(numericProductId ?? 0),
    enabled: validProductId,
  })

  const enquiryMutation = useMutation({
    mutationFn: submitEnquiry,
    retry: false,
    onSuccess: () => navigate('/enquiry/thank-you'),
    onSettled: () => {
      submissionLock.current = false
    },
  })

  function updateField(field: EnquiryField, value: string): void {
    setValues((current) => ({ ...current, [field]: value }))
    setValidationErrors((current) => ({ ...current, [field]: undefined }))
    enquiryMutation.reset()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (submissionLock.current || enquiryMutation.isPending || !productQuery.data) {
      return
    }

    const submission = {
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      message: values.message.trim(),
    }
    const errors = validateEnquiry(submission)
    setValidationErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    const request: EnquiryRequest = {
      productId: productQuery.data.id,
      name: submission.name,
      email: submission.email,
      message: submission.message,
      ...(submission.phone ? { phone: submission.phone } : {}),
    }
    submissionLock.current = true
    enquiryMutation.mutate(request)
  }

  const fieldErrors = {
    ...validationErrors,
    ...getServerFieldErrors(enquiryMutation.error),
  }
  const hasFieldErrors = Object.values(fieldErrors).some(Boolean)

  return (
    <section className={styles.page}>
      <header className={styles.heading}>
        <p className={styles.eyebrow}>Product enquiry</p>
        <h1>Ask us about this product</h1>
      </header>

      {!validProductId ? (
        <ErrorState message="This product ID is invalid." />
      ) : productQuery.isPending ? (
        <Loading label="Loading product details" />
      ) : productQuery.isError ? (
        <ErrorState
          message={
            productQuery.error instanceof ApiError && productQuery.error.status === 404
              ? 'This product could not be found.'
              : 'Unable to load this product. Please try again.'
          }
        />
      ) : (
        <div className={styles.content}>
          <section className={styles.productSummary} aria-labelledby="enquiry-product-title">
            <img
              src={productQuery.data.imageUrl}
              alt={productQuery.data.title}
              className={styles.productImage}
            />
            <div>
              <p className={styles.productCategory}>{productQuery.data.category}</p>
              <h2 id="enquiry-product-title">{productQuery.data.title}</h2>
              <p className={styles.productPrice}>{formatPrice(productQuery.data.price)}</p>
            </div>
          </section>

          <form
            className={styles.form}
            aria-label="Product enquiry form"
            noValidate
            onSubmit={handleSubmit}
          >
            <h2>Send an enquiry</h2>

            {hasFieldErrors && (
              <p className={styles.formError} role="alert">
                Please correct the highlighted fields.
              </p>
            )}
            {enquiryMutation.isError && !hasFieldErrors && (
              <p className={styles.formError} role="alert">
                {getSubmissionErrorMessage(enquiryMutation.error)}
              </p>
            )}

            <div className={styles.field}>
              <label htmlFor="enquiry-name">Name</label>
              <input
                id="enquiry-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={100}
                required
                disabled={enquiryMutation.isPending}
                value={values.name}
                onChange={(event) => updateField('name', event.target.value)}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? 'enquiry-name-error' : undefined}
              />
              {fieldErrors.name && (
                <p className={styles.fieldError} id="enquiry-name-error">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="enquiry-email">Email</label>
              <input
                id="enquiry-email"
                name="email"
                type="email"
                autoComplete="email"
                maxLength={254}
                required
                disabled={enquiryMutation.isPending}
                value={values.email}
                onChange={(event) => updateField('email', event.target.value)}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'enquiry-email-error' : undefined}
              />
              {fieldErrors.email && (
                <p className={styles.fieldError} id="enquiry-email-error">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="enquiry-phone">Phone (optional)</label>
              <input
                id="enquiry-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
                maxLength={30}
                disabled={enquiryMutation.isPending}
                value={values.phone}
                onChange={(event) => updateField('phone', event.target.value)}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? 'enquiry-phone-error' : undefined}
              />
              {fieldErrors.phone && (
                <p className={styles.fieldError} id="enquiry-phone-error">
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            <div className={styles.field}>
              <label htmlFor="enquiry-message">Message</label>
              <textarea
                id="enquiry-message"
                name="message"
                minLength={10}
                maxLength={2000}
                required
                disabled={enquiryMutation.isPending}
                rows={6}
                value={values.message}
                onChange={(event) => updateField('message', event.target.value)}
                aria-invalid={Boolean(fieldErrors.message)}
                aria-describedby={fieldErrors.message ? 'enquiry-message-error' : undefined}
              />
              {fieldErrors.message && (
                <p className={styles.fieldError} id="enquiry-message-error">
                  {fieldErrors.message}
                </p>
              )}
            </div>

            {enquiryMutation.isPending && (
              <p className={styles.pending} role="status">
                Submitting your enquiry...
              </p>
            )}

            <button className={styles.submitButton} type="submit" disabled={enquiryMutation.isPending}>
              {enquiryMutation.isPending ? 'Submitting...' : 'Submit enquiry'}
            </button>
          </form>
        </div>
      )}

      {productQuery.isError && (
        <Link className={styles.backLink} to="/">
          Return to the catalogue
        </Link>
      )}
    </section>
  )
}

function validateEnquiry(values: EnquiryFormValues): FieldErrors {
  const errors: FieldErrors = {}
  if (!values.name) {
    errors.name = 'Name is required.'
  } else if (values.name.length > 100) {
    errors.name = 'Name must be 100 characters or fewer.'
  }

  if (!values.email) {
    errors.email = 'Email is required.'
  } else if (values.email.length > 254) {
    errors.email = 'Email must be 254 characters or fewer.'
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = 'Enter a valid email address.'
  }

  if (values.phone.length > 30) {
    errors.phone = 'Phone must be 30 characters or fewer.'
  }

  if (!values.message) {
    errors.message = 'Message is required.'
  } else if (values.message.length < 10) {
    errors.message = 'Message must be at least 10 characters.'
  } else if (values.message.length > 2000) {
    errors.message = 'Message must be 2000 characters or fewer.'
  }

  return errors
}

function getServerFieldErrors(error: unknown): FieldErrors {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR') {
    return {}
  }

  if (!Array.isArray(error.details)) {
    return {}
  }

  const fieldErrors: FieldErrors = {}
  const details: unknown[] = error.details
  for (const detail of details) {
    if (
      typeof detail !== 'object' ||
      detail === null ||
      !('path' in detail) ||
      !('message' in detail) ||
      !Array.isArray(detail.path) ||
      typeof detail.message !== 'string'
    ) {
      continue
    }

    const field = detail.path[0]
    if (isEnquiryField(field) && fieldErrors[field] === undefined) {
      fieldErrors[field] = detail.message
    }
  }

  return fieldErrors
}

function isEnquiryField(value: unknown): value is EnquiryField {
  return value === 'name' || value === 'email' || value === 'phone' || value === 'message'
}

function getSubmissionErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'VALIDATION_ERROR') {
      return 'Please check your details and try again.'
    }
    if (error.status === 502) {
      return 'We could not deliver your enquiry. Please try again.'
    }
    return error.message
  }

  return 'Unable to submit your enquiry. Please try again.'
}
