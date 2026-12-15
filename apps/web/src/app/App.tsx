import { useState } from 'react'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { routes } from './routes'

export function App() {
  // Created on the first render, not on import: the first loaders start when the app mounts.
  const [router] = useState(() => createBrowserRouter(routes))

  return <RouterProvider router={router} />
}
