import CashierPOS from '../components/CashierPOS';

export default function POSPage() {
  return (
    <main className="container-wrapper">
      <div className="page-header-block">
        <div>
          <h1 className="main-title">Aplikasi Kasir POS</h1>
          <p className="subtitle">Sistem Kasir Pintar Berbasis AI Vision & Terintegrasi ERP</p>
        </div>
      </div>
      <CashierPOS />
    </main>
  );
}
