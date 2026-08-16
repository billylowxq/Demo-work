import type { Metadata, Viewport } from 'next'
import './globals.css'
import { StoreProvider } from '@/lib/store'
import BottomNav from '@/components/BottomNav'

export const metadata: Metadata = {
  title: 'The Honest App — KL Food',
  description:
    'Verified, credibility-weighted food reviews for Kuala Lumpur. Reviews from people who actually showed up.',
}

export const viewport: Viewport = {
  themeColor: '#100e0c',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StoreProvider>
          <div className="shell pb-24">{children}</div>
          <BottomNav />
        </StoreProvider>
      </body>
    </html>
  )
}
