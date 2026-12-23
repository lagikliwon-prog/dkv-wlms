import { useState } from "react";
import { LockKeyhole } from "lucide-react";
import { StoreProvider, useStore } from "./lib/store";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import { ToastViewport } from "./components/ui";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Fasilitas from "./pages/Fasilitas";
import Inventaris from "./pages/Inventaris";
import Peminjaman from "./pages/Peminjaman";
import Kegiatan from "./pages/Kegiatan";
import StokBahan from "./pages/StokBahan";
import Pemeliharaan from "./pages/Pemeliharaan";
import Laporan from "./pages/Laporan";
import Pengguna from "./pages/Pengguna";
import Dokumen from "./pages/Dokumen";
import Panduan from "./pages/Panduan";
import Home from "./pages/Home";

function AccessDenied({ label }: { label: string }) {
  const { navigate } = useStore();
  return (
    <div className="flex flex-col items-center justify-center gap-3 p-16 text-center">
      <span className="rounded-3xl bg-night p-5 text-amber"><LockKeyhole size={36} strokeWidth={1.5} /></span>
      <h2 className="font-display text-xl font-black text-ink">Akses Terbatas</h2>
      <p className="max-w-sm text-[11px] font-medium text-ink-soft">Peran Anda tidak memiliki izin membuka <b>{label}</b>. Hubungi Super Admin atau Ketua Bengkel DKV bila memerlukan akses.</p>
      <button onClick={() => navigate("dashboard")} className="mt-1 rounded-2xl bg-night px-5 py-2.5 text-[10.5px] font-extrabold uppercase tracking-wider text-cream transition hover:bg-night-2">Kembali ke Dasbor</button>
    </div>
  );
}

function Shell() {
  const { db, user, route, can } = useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  void db;

  if (!user) return route === "login" ? <Login /> : <Home />;

  let page: React.ReactNode;
  switch (route) {
    case "dashboard": page = <Dashboard />; break;
    case "fasilitas": page = <Fasilitas />; break;
    case "inventaris": page = <Inventaris />; break;
    case "peminjaman": page = <Peminjaman />; break;
    case "kegiatan": page = <Kegiatan />; break;
    case "bahan": page = <StokBahan />; break;
    case "pemeliharaan": page = <Pemeliharaan />; break;
    case "laporan": page = can("viewReports") ? <Laporan /> : <AccessDenied label="Laporan Operasional" />; break;
    case "pengguna": page = can("manageUsers") ? <Pengguna /> : <AccessDenied label="Pengguna & Peran" />; break;
    case "dokumen": page = <Dokumen />; break;
    case "panduan": page = <Panduan />; break;
    default: page = <Dashboard />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-paper">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="print-full flex min-w-0 flex-1 flex-col lg:pl-[268px]">
        <TopBar onOpenMobile={() => setMobileOpen(true)} />
        <main className="scrollbar-thin min-w-0 flex-1 overflow-y-auto">{page}</main>
      </div>
      <ToastViewport />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}
