export type EnquiryRequest = {
  productId: number
  name: string
  email: string
  phone?: string
  message: string
}

export type EnquiryResponse = {
  message: string
}
