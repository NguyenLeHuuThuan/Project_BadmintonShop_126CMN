export default function App() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6">
      <div className="max-w-lg w-full rounded-2xl bg-white p-8 shadow-sm border border-slate-200 text-center space-y-3">
        <h1 className="text-2xl font-bold tracking-tight">Badminton Shop - Base Frontend</h1>
        <p className="text-sm text-slate-600">
          ReactJS + Vite + TailwindCSS base template (Mô hình 1: Một cửa hàng duy nhất).
        </p>
        <p className="text-xs text-slate-400">
          API Endpoint: {import.meta.env.VITE_API_URL || 'http://localhost:8000/api'}
        </p>
      </div>
    </main>
  );
}
