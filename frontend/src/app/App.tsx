import { Suspense } from 'react';
import { RouterProvider } from 'react-router';
import { router } from './routes.tsx';
import { AuthProvider } from '../contexts/AuthContext';

export default function App() {
  return (
    <AuthProvider>
      <Suspense fallback={<p className="p-8 text-center" role="status">Loading…</p>}><RouterProvider router={router} /></Suspense>
    </AuthProvider>
  );
}
