export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fi">
      <body className="min-h-screen bg-white text-gray-900">{children}</body>
    </html>
  );
}
