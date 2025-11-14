import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Айкол',
  description: 'Чат-интерфейс для вопросов о юридических документах',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" style={{ margin: 0, padding: 0, background: '#0d0d0d' }}>
      <body style={{
        margin: 0,
        padding: 0,
        fontFamily: "'Consolas', 'Monaco', 'Courier New', monospace",
        background: '#0d0d0d',
        color: '#e0e0e0'
      }}>
        {children}
      </body>
    </html>
  );
}
