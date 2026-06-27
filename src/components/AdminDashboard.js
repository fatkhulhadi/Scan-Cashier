'use client';

import React, { useState, useEffect, useRef } from 'react';
import { getRGBVector } from '../utils/imageMatcher';

export default function AdminDashboard() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({
    sku: '',
    name: '',
    category: 'Minuman',
    buyPrice: '',
    sellPrice: '',
    stock: ''
  });
  
  // Camera sampling state
  const [samplingActive, setSamplingActive] = useState(false);
  const [samples, setSamples] = useState([]); // array of { base64, vector }
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState(null);
  
  const videoRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    try {
      const res = await fetch('/api/products');
      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
      }
    } catch (err) {
      console.error('Error fetching products:', err);
    } finally {
      setLoading(false);
    }
  };

  // Start webcam for sampling
  const startSamplingCamera = async () => {
    setSamplingActive(true);
    setSamples([]);
    setMessage(null);
    
    // Give state updates time to render the video element
    setTimeout(async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: 'environment' },
          audio: false
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error('Error opening camera for sampling:', err);
        alert('Gagal membuka kamera. Harap izinkan akses kamera.');
        setSamplingActive(false);
      }
    }, 100);
  };

  const stopSamplingCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setSamplingActive(false);
  };

  // Capture single packaging sample photo
  const captureSample = () => {
    if (!videoRef.current || videoRef.current.readyState !== 4) return;

    // Create high-res thumbnail for upload (cloud upload simulation)
    const mainCanvas = document.createElement('canvas');
    mainCanvas.width = 320;
    mainCanvas.height = 240;
    const mainCtx = mainCanvas.getContext('2d');
    mainCtx.drawImage(videoRef.current, 0, 0, 320, 240);
    const base64Image = mainCanvas.toDataURL('image/jpeg');

    // Extract the 16x16 RGB vector for client-side AI training
    const vector = getRGBVector(videoRef.current);

    if (vector && vector.length === 768) {
      setSamples(prev => [...prev, { base64: base64Image, vector }]);
      // play short camera click sound
      try {
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(1200, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.05);
      } catch (e) {}
    } else {
      alert('Gagal mengekstrak fitur visual. Silakan coba lagi.');
    }
  };

  // Handle standard form changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Submit Product + Upload Images + Sync visualData vectors
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!formData.sku || !formData.name || !formData.buyPrice || !formData.sellPrice || !formData.stock) {
      alert('Mohon lengkapi semua kolom produk!');
      return;
    }

    if (samples.length < 5) {
      alert(`Min. ambil 5-10 sampel foto kemasan produk! Anda baru mengambil ${samples.length} foto.`);
      return;
    }

    setUploading(true);
    setMessage({ type: 'info', text: 'Mengunggah sampel foto ke Cloud Storage...' });

    try {
      const imageUrls = [];
      const visualVectors = samples.map(s => s.vector);

      // Upload each sample photo to simulate Cloud Image Storage (Cloudinary/Supabase)
      for (let i = 0; i < samples.length; i++) {
        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image: samples[i].base64,
            filename: `${formData.sku}_angle_${i + 1}_${Date.now()}.jpg`
          })
        });
        const uploadData = await uploadRes.json();
        if (uploadData.success) {
          imageUrls.push(uploadData.imageUrl);
        }
      }

      setMessage({ type: 'info', text: 'Menyimpan produk ke database ERP...' });

      // Save product details, Cloud URL images, and raw client-side RGB vectors
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          images: imageUrls,
          visualData: visualVectors
        })
      });

      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Produk berhasil didaftarkan dan model AI diperbarui!' });
        setFormData({
          sku: '',
          name: '',
          category: 'Minuman',
          buyPrice: '',
          sellPrice: '',
          stock: ''
        });
        setSamples([]);
        stopSamplingCamera();
        fetchProducts();
      } else {
        setMessage({ type: 'error', text: data.error || 'Gagal menyimpan produk.' });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Gagal menghubungi server ERP.' });
    } finally {
      setUploading(false);
    }
  };

  // Export JSON dataset
  const exportDataset = () => {
    const dataset = products.map(p => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      sellPrice: p.sellPrice,
      images: p.images,
      visualDataCount: p.visualData.length,
      visualData: p.visualData // Raw vectors for Roboflow or other ML pipelines
    }));

    const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AI_Vision_Cashier_Dataset_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="admin-grid">
      {/* Left Column: Form & Visual Sampling */}
      <div className="admin-card glass-card">
        <h2 className="card-title">Registrasi Produk Baru</h2>
        
        <form onSubmit={handleSaveProduct} className="product-form">
          <div className="form-row-2">
            <div className="form-group">
              <label htmlFor="sku">Kode SKU Produk</label>
              <input 
                id="sku"
                type="text" 
                name="sku"
                value={formData.sku}
                onChange={handleInputChange}
                placeholder="Misal: AQUA-330" 
                required 
                className="form-control"
              />
            </div>
            <div className="form-group">
              <label htmlFor="category">Kategori</label>
              <select 
                id="category"
                name="category"
                value={formData.category}
                onChange={handleInputChange}
                className="form-control"
              >
                <option value="Minuman">Minuman</option>
                <option value="Makanan Instan">Makanan Instan</option>
                <option value="Camilan">Camilan / Snack</option>
                <option value="Bakery">Bakery</option>
                <option value="Buah & Sayur">Buah & Sayur</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="name">Nama Produk</label>
            <input 
              id="name"
              type="text" 
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              placeholder="Masukkan nama produk secara lengkap..." 
              required 
              className="form-control"
            />
          </div>

          <div className="form-row-3">
            <div className="form-group">
              <label htmlFor="buyPrice">Harga Beli (Rp)</label>
              <input 
                id="buyPrice"
                type="number" 
                name="buyPrice"
                value={formData.buyPrice}
                onChange={handleInputChange}
                placeholder="Harga beli ERP" 
                required 
                className="form-control"
              />
            </div>
            <div className="form-group">
              <label htmlFor="sellPrice">Harga Jual (Rp)</label>
              <input 
                id="sellPrice"
                type="number" 
                name="sellPrice"
                value={formData.sellPrice}
                onChange={handleInputChange}
                placeholder="Harga jual POS" 
                required 
                className="form-control"
              />
            </div>
            <div className="form-group">
              <label htmlFor="stock">Stok Awal</label>
              <input 
                id="stock"
                type="number" 
                name="stock"
                value={formData.stock}
                onChange={handleInputChange}
                placeholder="Jumlah unit" 
                required 
                className="form-control"
              />
            </div>
          </div>

          {/* AI Visual Sampling Module */}
          <div className="sampling-module">
            <h3 className="sampling-title">
              Pengambilan Sampel Visual AI Kemasan
            </h3>
            
            {!samplingActive ? (
              <button 
                type="button" 
                onClick={startSamplingCamera}
                className="btn btn-secondary btn-full"
              >
                📹 Nyalakan Kamera untuk Ambil Sampel
              </button>
            ) : (
              <div className="sampling-active-layout">
                <div className="video-preview-wrapper">
                  <video ref={videoRef} autoPlay playsInline muted className="sampling-video"></video>
                  <div className="crosshair"></div>
                </div>
                
                <div className="sampling-controls">
                  <button 
                    type="button" 
                    onClick={captureSample} 
                    className="btn btn-primary"
                  >
                    📸 Ambil Sampel ({samples.length} / 10)
                  </button>
                  <button 
                    type="button" 
                    onClick={stopSamplingCamera} 
                    className="btn btn-outline"
                  >
                    Matikan Kamera
                  </button>
                </div>

                <p className="sampling-hint">
                  Arahkan kemasan produk ke kamera dari beberapa sudut berbeda (depan, belakang, atas, samping) dan klik tombol Ambil Sampel (Min. 5 foto).
                </p>
                
                {/* Image thumbnails carousel */}
                {samples.length > 0 && (
                  <div className="samples-thumbnail-grid">
                    {samples.map((s, idx) => (
                      <div key={idx} className="sample-thumb-wrapper">
                        <img src={s.base64} alt={`Sample ${idx+1}`} className="sample-thumb-img" />
                        <span className="thumb-count">{idx+1}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {message && (
            <div className={`form-alert alert-${message.type}`}>
              {message.text}
            </div>
          )}

          <button 
            type="submit" 
            disabled={uploading || samples.length < 5}
            className="btn btn-primary btn-full submit-product-btn"
          >
            {uploading ? 'Sinkronisasi Model AI & DB...' : 'Simpan Produk Baru (Min. 5 Sampel)'}
          </button>
        </form>
      </div>

      {/* Right Column: Inventory Table & Export */}
      <div className="admin-card glass-card">
        <div className="table-header">
          <h2 className="card-title">Daftar Inventaris ERP</h2>
          <button 
            onClick={exportDataset}
            className="btn btn-outline"
            title="Ekspor Dataset JSON untuk Model AI Eksternal"
          >
            📥 Ekspor Dataset (JSON)
          </button>
        </div>

        {loading ? (
          <div className="loading-table">Memuat data inventaris...</div>
        ) : (
          <div className="table-responsive">
            <table className="inventory-table">
              <thead>
                <tr>
                  <th>Produk</th>
                  <th>Kategori</th>
                  <th>Stok</th>
                  <th>Harga Jual</th>
                  <th>Sampel AI</th>
                </tr>
              </thead>
              <tbody>
                {products.map(p => (
                  <tr key={p.id}>
                    <td>
                      <div className="inv-product-cell">
                        <div className="inv-avatar">
                          {p.images && p.images.length > 0 ? (
                            <img src={p.images[0]} alt={p.name} />
                          ) : (
                            <div className="avatar-placeholder">{p.name.charAt(0)}</div>
                          )}
                        </div>
                        <div>
                          <div className="inv-name">{p.name}</div>
                          <div className="inv-sku">{p.sku}</div>
                        </div>
                      </div>
                    </td>
                    <td>{p.category}</td>
                    <td>
                      <span className={`stock-badge ${p.stock <= 20 ? 'low-stock' : ''}`}>
                        {p.stock} pcs
                      </span>
                    </td>
                    <td>Rp {p.sellPrice.toLocaleString('id-ID')}</td>
                    <td>
                      <span className={`ai-badge ${p.visualData && p.visualData.length > 0 ? 'trained' : 'untrained'}`}>
                        {p.visualData ? p.visualData.length : 0} Sampel
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
