const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

export type ApiErrorBody = {
  error: {
    code: string
    message: string
    details?: unknown
  }
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details?: unknown

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) {
    return false
  }

  const error = value.error
  if (typeof error !== 'object' || error === null) {
    return false
  }

  const record = error as Record<string, unknown>
  return typeof record.code === 'string' && typeof record.message === 'string'
}

/**
 * Testing deployment
 * Calls the backend and leaves response validation to the endpoint wrapper.
 * In development, use the relative `/api` base so the Vite proxy forwards requests.
 */
export async function apiClient(
  path: string,
  init?: RequestInit,
  options?: { expectedStatus?: number },
): Promise<unknown> {
  const headers = new Headers(init?.headers)
  headers.set('Accept', 'application/json')
  headers.set('ngrok-skip-browser-warning', 'true')
  if (init?.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  })

  const text = await response.text()
  let payload: unknown
  if (text !== '') {
    try {
      payload = JSON.parse(text) as unknown
    } catch {
      throw new ApiError(response.status, 'INTERNAL_ERROR', 'Response was not JSON')
    }
  }

  if (!response.ok) {
    if (isApiErrorBody(payload)) {
      throw new ApiError(
        response.status,
        payload.error.code,
        payload.error.message,
        payload.error.details,
      )
    }
    throw new ApiError(
      response.status,
      'INTERNAL_ERROR',
      response.statusText || 'Request failed',
    )
  }

  if (options?.expectedStatus !== undefined && response.status !== options.expectedStatus) {
    throw new ApiError(
      response.status,
      'UNEXPECTED_STATUS',
      'The server returned an unexpected response.',
    )
  }

  return payload
}
