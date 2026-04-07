import type { Metadata } from 'next';
import { Epilogue, Manrope } from 'next/font/google';
import './globals.css';

const epilogue = Epilogue({
  variable: '--font-epilogue',
  subsets: ['latin'],
});

const manrope = Manrope({
  variable: '--font-manrope',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Tinds RSVP Widget',
  description: 'Premium RSVP system for Tinds',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${epilogue.variable} ${manrope.variable} antialiased selection:bg-red-500 selection:text-white`}
    >
      <body className="min-h-[100dvh] flex flex-col font-body bg-surface text-on-surface">
        {children}
      </body>
    </html>
  );
}
