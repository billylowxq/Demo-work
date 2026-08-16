import type { Metadata, Viewport } from 'next'
import './globals.css'
import { StoreProvider } from '@/lib/store'
import BottomNav from '@/components/BottomNav'
import Gate from '@/components/Gate'

export const metadata: Metadata = {
  title: 'The Honest App — KL Food',
  description:
    'Verified, credibility-weighted reviews for Kuala Lumpur. Reviews from people who actually showed up.',
}

export const viewport: Viewport = {
  themeColor: '#12294d',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StoreProvider>
          <Gate>
            <div className="shell pb-24">{children}</div>
            <BottomNav />
          </Gate>
        </StoreProvider>
      </body>
    </html>
  )
}
