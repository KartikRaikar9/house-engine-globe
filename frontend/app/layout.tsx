import './globals.css';
import type { ReactNode } from 'react';
import { Cormorant_Garamond, Urbanist } from 'next/font/google';
import ScrollAtmosphere from './components/scroll-atmosphere';

const headingFont = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-heading',
});

const bodyFont = Urbanist({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-body',
});

export const metadata = {
  title: 'AeroAbode',
  description: 'Geo-spatial real estate search engine',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        className={`${headingFont.variable} ${bodyFont.variable} min-h-screen text-slate-50 antialiased`}
        style={{ fontFamily: 'var(--font-body)' }}
      >
        <ScrollAtmosphere />
        <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
          <div className="scroll-gradient-shift absolute inset-0" />
          <div className="absolute -top-20 -left-24 h-80 w-80 rounded-full bg-cyan-200/20 blur-3xl" />
          <div className="absolute top-24 right-0 h-96 w-96 rounded-full bg-teal-300/20 blur-3xl" />
        </div>
        <header className="mx-auto mt-5 flex w-[min(1100px,92vw)] items-center justify-between rounded-2xl border border-cyan-100/20 bg-slate-900/45 px-6 py-4 backdrop-blur-xl fade-rise">
          <div className="text-2xl tracking-wide" style={{ fontFamily: 'var(--font-heading)' }}>
            AeroAbode
          </div>
          <nav className="flex gap-2 text-sm text-slate-300">
            <a href="/" className="rounded-lg px-3 py-1.5 hover:bg-white/10 hover:text-cyan-100">Home</a>
            <a href="/search" className="rounded-lg px-3 py-1.5 hover:bg-white/10 hover:text-cyan-100">Search</a>
            <a href="/globe" className="rounded-lg border border-cyan-100/35 bg-cyan-100/10 px-3 py-1.5 text-cyan-100 hover:bg-cyan-100/20">Globe 3D</a>
            <a href="/auth/login" className="rounded-lg px-3 py-1.5 hover:bg-white/10 hover:text-cyan-100">Login</a>
          </nav>
        </header>
        <main className="mx-auto w-[min(1100px,92vw)] px-1 py-8">{children}</main>
      </body>
    </html>
  );
}

