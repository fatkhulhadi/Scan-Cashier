import { Outfit } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
});

export const metadata = {
  title: "AI Vision Cashier — Sistem Kasir Pintar & Integrasi ERP",
  description: "Sistem Kasir Ritel berbasis Computer Vision untuk pemindaian produk non-barcode menggunakan Next.js dan Antigravity Framework.",
  robots: "index, follow",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${outfit.variable} dark-mode`}>
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
      </head>
      <body>
        <header className="glass-nav">
          <div className="nav-container">
            <div className="nav-logo">
              <span className="logo-sparkle">✨</span>
              <span className="logo-text">AI VISION CASHIER</span>
              <span className="logo-badge">ERP INTEGRATED</span>
            </div>
            
            <nav className="nav-links">
              <Link href="/" className="nav-item">
                <span className="nav-icon">🛒</span> Kasir POS
              </Link>
              <Link href="/admin" className="nav-item">
                <span className="nav-icon">📊</span> Admin Dashboard
              </Link>
            </nav>
            
            <div className="nav-status">
              <span className="online-indicator"></span>
              <span className="online-text">ERP ONLINE</span>
            </div>
          </div>
        </header>
        
        <div className="content-container">
          {children}
        </div>
        
        <footer className="footer-bar">
          <p>© 2026 AI Vision Cashier System. Ditenagai oleh Antigravity PHP Framework & Next.js.</p>
        </footer>
      </body>
    </html>
  );
}
