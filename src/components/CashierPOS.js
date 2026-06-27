'use client';

import React, { useState, useEffect } from 'react';
import VisualScanner from './VisualScanner';

export default function CashierPOS() {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [alternatives, setAlternatives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState(null);

  // Scanning cooldown to prevent adding the same item repeatedly
  const [lastAddedId, setLastAddedId] = useState(null);
  const [cooldownActive, setCooldownActive] = useState(false);
  const [scanMessage, setScanMessage] = useState('');

  // Checkout modal states
  const [showCheckout, setShowCheckout] = useState(false);
  const [cashAmount, setCashAmount] = useState('');
  const [changeAmount, setChangeAmount] = useState(0);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(null);
  
  // Audio feedback on scan (synthesized beep using Web Audio API!)
  const playBeep = (freq = 800, duration = 0.15) => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.type = 'sine';
      oscillator.frequency.value = freq;
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + duration);

      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + duration);
    } catch (e) {
      console.warn('Web Audio API not supported or blocked:', e);
    }
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch('/api/products');
      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
      } else {
        setErrorMessage(data.error);
      }
    } catch (err) {
      setErrorMessage('Koneksi database terputus. Gagal memuat data produk.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const addToCart = (product, confidence = 100) => {
    // Avoid double trigger if cooldown active for the SAME product
    if (cooldownActive && lastAddedId === product.id) {
      return;
    }

    setCart(prevCart => {
      const existing = prevCart.find(item => item.id === product.id);
      if (existing) {
        return prevCart.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        return [...prevCart, { ...product, quantity: 1 }];
      }
    });

    playBeep(880, 0.12);
    setLastAddedId(product.id);
    setCooldownActive(true);
    setScanMessage(`Berhasil menambahkan: ${product.name} (${confidence}%)`);
    setAlternatives([]); // Clear overrides once resolved

    // Active cooldown for 2.5 seconds to let the cashier remove the product
    setTimeout(() => {
      setCooldownActive(false);
      setScanMessage('');
    }, 250);
  };

  const removeFromCart = (id) => {
    setCart(prevCart => prevCart.filter(item => item.id !== id));
    playBeep(440, 0.1);
  };

  const updateQuantity = (id, newQty) => {
    if (newQty <= 0) {
      removeFromCart(id);
      return;
    }
    setCart(prevCart => prevCart.map(item => 
      item.id === id ? { ...item, quantity: newQty } : item
    ));
  };

  const handleProductDetected = (product, confidence) => {
    addToCart(product, confidence);
  };

  const handleLowConfidenceDetected = (altMatches) => {
    // If cooldown is active, we don't flash suggestions
    if (cooldownActive) return;
    setAlternatives(altMatches);
  };

  // Calculations
  const subtotal = cart.reduce((sum, item) => sum + (item.sellPrice * item.quantity), 0);
  const tax = Math.round(subtotal * 0.11); // PPN 11% Indonesian standard
  const total = subtotal + tax;

  // Checkout flows
  useEffect(() => {
    if (showCheckout) {
      const cash = parseFloat(cashAmount) || 0;
      setChangeAmount(Math.max(0, cash - total));
    }
  }, [cashAmount, total, showCheckout]);

  const handlePay = async (e) => {
    e.preventDefault();
    const cash = parseFloat(cashAmount) || 0;
    if (cash < total) {
      alert('Jumlah uang pembayaran kurang!');
      return;
    }

    setCheckoutLoading(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map(item => ({ id: item.id, quantity: item.quantity }))
        })
      });
      const data = await res.json();
      if (data.success) {
        playBeep(1200, 0.3);
        setCheckoutSuccess({
          transactionId: data.transactionId,
          totalAmount: data.totalAmount,
          cash,
          change: cash - total
        });
        setCart([]);
        fetchProducts(); // Refresh products database (stock update)
      } else {
        alert(data.error || 'Gagal memproses transaksi.');
      }
    } catch (err) {
      alert('Gagal menghubungi API ERP Cashier.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  const closeCheckoutModal = () => {
    setShowCheckout(false);
    setCheckoutSuccess(null);
    setCashAmount('');
  };

  if (loading) {
    return <div className="loading-screen">Memuat Modul Kasir...</div>;
  }

  return (
    <div className="pos-grid">
      {/* Left Column: AI Camera Scanner & Override Recommendations */}
      <div className="scanner-section">
        <h2 className="section-title">Nampan AI Vision</h2>
        
        <VisualScanner 
          products={products} 
          onProductDetected={handleProductDetected} 
          onLowConfidenceDetected={handleLowConfidenceDetected}
          isScanningPaused={showCheckout || cooldownActive}
        />

        {scanMessage && (
          <div className="scan-cooldown-alert">
            <span className="sparkle-icon">✨</span> {scanMessage}
          </div>
        )}

        {/* Low Confidence Manual Override Area */}
        <div className="override-panel">
          <h3 className="panel-subtitle">Rekomendasi Alternatif (Keyakinan Rendah)</h3>
          {alternatives.length > 0 ? (
            <div className="alternatives-list">
              <p className="override-hint">AI mendeteksi beberapa kemiripan. Silakan pilih secara manual jika cocok:</p>
              {alternatives.map((alt, index) => (
                <div key={alt.product.id} className="alternative-card">
                  <div className="alt-details">
                    <span className="alt-badge">#{index + 1} Match ({alt.confidence}%)</span>
                    <h4 className="alt-name">{alt.product.name}</h4>
                    <span className="alt-sku">{alt.product.sku} — Rp {alt.product.sellPrice.toLocaleString('id-ID')}</span>
                  </div>
                  <button 
                    onClick={() => addToCart(alt.product, alt.confidence)}
                    className="btn btn-override"
                  >
                    Pilih Produk
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="override-empty">
              Tidak ada rekomendasi aktif. Letakkan barang di area kamera untuk pemindaian.
            </div>
          )}
        </div>
      </div>

      {/* Right Column: Shopping Cart & ERP Receipt Details */}
      <div className="cart-section">
        <div className="cart-header">
          <h2 className="section-title">Keranjang POS</h2>
          <span className="item-count-badge">{cart.reduce((s, i) => s + i.quantity, 0)} Item</span>
        </div>

        <div className="cart-items-wrapper">
          {cart.length > 0 ? (
            <div className="cart-table">
              {cart.map(item => (
                <div key={item.id} className="cart-row">
                  <div className="cart-product-info">
                    <div className="cart-product-avatar">
                      {item.images && item.images.length > 0 ? (
                        <img src={item.images[0]} alt={item.name} />
                      ) : (
                        <div className="avatar-placeholder">{item.name.charAt(0)}</div>
                      )}
                    </div>
                    <div>
                      <h4 className="cart-item-name">{item.name}</h4>
                      <span className="cart-item-sku">{item.sku}</span>
                    </div>
                  </div>
                  
                  <div className="cart-item-price">
                    Rp {item.sellPrice.toLocaleString('id-ID')}
                  </div>

                  <div className="cart-item-qty">
                    <button 
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      className="qty-btn"
                    >
                      -
                    </button>
                    <span className="qty-val">{item.quantity}</span>
                    <button 
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      className="qty-btn"
                    >
                      +
                    </button>
                  </div>

                  <div className="cart-item-subtotal">
                    Rp {(item.sellPrice * item.quantity).toLocaleString('id-ID')}
                  </div>

                  <button 
                    onClick={() => removeFromCart(item.id)}
                    className="delete-btn"
                    title="Hapus barang"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="cart-empty">
              <svg width="64" height="64" fill="none" stroke="currentColor" strokeWidth="1" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
              </svg>
              <p>Keranjang kosong. Hadapkan kemasan produk ke kamera kasir untuk mendeteksi secara visual.</p>
            </div>
          )}
        </div>

        {/* Pricing Summary */}
        <div className="billing-summary">
          <div className="bill-row">
            <span>Subtotal</span>
            <span>Rp {subtotal.toLocaleString('id-ID')}</span>
          </div>
          <div className="bill-row">
            <span>PPN (11%)</span>
            <span>Rp {tax.toLocaleString('id-ID')}</span>
          </div>
          <div className="bill-row divider"></div>
          <div className="bill-row total">
            <span>Grand Total</span>
            <span className="total-highlight">Rp {total.toLocaleString('id-ID')}</span>
          </div>
          
          <button 
            disabled={cart.length === 0}
            onClick={() => setShowCheckout(true)}
            className="btn btn-primary btn-checkout"
          >
            Selesai & Bayar (F8)
          </button>
        </div>
      </div>

      {/* Checkout Modal Overlay */}
      {showCheckout && (
        <div className="modal-overlay">
          <div className="modal-content glass-card">
            <button className="modal-close" onClick={closeCheckoutModal}>×</button>
            
            {!checkoutSuccess ? (
              <>
                <h3 className="modal-title">Pembayaran POS</h3>
                <form onSubmit={handlePay} className="payment-form">
                  <div className="bill-large">
                    <span className="label">TOTAL HARGA</span>
                    <span className="val">Rp {total.toLocaleString('id-ID')}</span>
                  </div>

                  <div className="form-group">
                    <label htmlFor="cash">Uang Diterima (Rp)</label>
                    <input 
                      id="cash"
                      type="number"
                      placeholder="Masukkan nominal tunai..."
                      value={cashAmount}
                      onChange={(e) => setCashAmount(e.target.value)}
                      required
                      autoFocus
                      className="form-control large-input"
                    />
                  </div>

                  <div className="change-display">
                    <span className="label">Kembalian</span>
                    <span className={`val ${changeAmount > 0 ? 'text-green' : ''}`}>
                      Rp {changeAmount.toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="quick-cash-grid">
                    {[total, 5000, 10000, 20000, 50000, 100000].map(val => {
                      const rounded = val === total ? total : Math.ceil(total / val) * val;
                      return (
                        <button
                          key={rounded}
                          type="button"
                          onClick={() => setCashAmount(rounded.toString())}
                          className="btn-quick-cash"
                        >
                          Rp {rounded.toLocaleString('id-ID')}
                        </button>
                      );
                    })}
                  </div>

                  <button 
                    type="submit" 
                    disabled={checkoutLoading || parseFloat(cashAmount) < total}
                    className="btn btn-primary btn-submit-payment"
                  >
                    {checkoutLoading ? 'Memproses Jurnal ERP...' : 'Konfirmasi & Cetak Struk'}
                  </button>
                </form>
              </>
            ) : (
              <div className="receipt-success">
                <div className="success-icon">✓</div>
                <h3 className="modal-title text-green">Transaksi Berhasil</h3>
                <p className="tx-id-tag">ID Transaksi: {checkoutSuccess.transactionId}</p>
                
                <div className="receipt-paper">
                  <div className="receipt-header">
                    <h4>SMART AI VISION POS</h4>
                    <p>Antigravity ERP Integrated</p>
                  </div>
                  <div className="receipt-divider">--------------------------------</div>
                  <div className="receipt-detail-row">
                    <span>Total Pembelanjaan</span>
                    <span>Rp {checkoutSuccess.totalAmount.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="receipt-detail-row">
                    <span>Bayar (Tunai)</span>
                    <span>Rp {checkoutSuccess.cash.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="receipt-detail-row font-bold">
                    <span>Kembalian</span>
                    <span>Rp {checkoutSuccess.change.toLocaleString('id-ID')}</span>
                  </div>
                  <div className="receipt-divider">--------------------------------</div>
                  <p className="receipt-footer">Terima kasih atas kunjungan Anda!</p>
                </div>

                <button 
                  onClick={closeCheckoutModal}
                  className="btn btn-primary btn-done"
                >
                  Transaksi Baru
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
