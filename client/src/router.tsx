import { createBrowserRouter, type RouteObject } from 'react-router-dom'
import { Layout } from './components/Layout/Layout.tsx'
import { CategoryPage } from './pages/CategoryPage/CategoryPage.tsx'
import { EnquiryPage } from './pages/EnquiryPage/EnquiryPage.tsx'
import { HomePage } from './pages/HomePage/HomePage.tsx'
import { ProductPage } from './pages/ProductPage/ProductPage.tsx'
import { SearchPage } from './pages/SearchPage/SearchPage.tsx'
import { ThankYouPage } from './pages/ThankYouPage/ThankYouPage.tsx'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'categories/:category', element: <CategoryPage /> },
      { path: 'category/:category', element: <CategoryPage /> },
      { path: 'search', element: <SearchPage /> },
      { path: 'products/:id', element: <ProductPage /> },
      { path: 'enquiry/:productId', element: <EnquiryPage /> },
      { path: 'enquiry/thank-you', element: <ThankYouPage /> },
    ],
  },
]

export const router = createBrowserRouter(routes)
