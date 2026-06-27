import AdminDashboard from '../../components/AdminDashboard';

export default function AdminPage() {
  return (
    <main className="container-wrapper">
      <div className="page-header-block">
        <div>
          <h1 className="main-title">Dashboard Inventaris & AI Training</h1>
          <p className="subtitle">Registrasi Produk, Onboarding Sudut Visual AI, dan Pengawasan ERP</p>
        </div>
      </div>
      <AdminDashboard />
    </main>
  );
}
