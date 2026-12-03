# Product Catalogue client

React SPA. It talks only to the backend API.

```bash
npm install
npm run dev
```

The dev server proxies `/api` to `http://localhost:3001`. The client environment example uses the relative `/api` base path for local development. Set `VITE_API_BASE_URL` to the API origin (no trailing slash) when the API is hosted separately.

```bash
npm test
npm run build
```
