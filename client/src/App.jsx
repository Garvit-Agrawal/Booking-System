import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import MyBookingsPage from './pages/MyBookingsPage';
import PaymentPage from './pages/PaymentPage';
import SeatSelectionPage from './pages/SeatSelectionPage';
import ShowsPage from './pages/ShowsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-950 text-slate-100">
          <Navbar />
          <main className="max-w-6xl mx-auto px-6 py-8">
            <Routes>
              <Route path="/" element={<ShowsPage />} />
              <Route path="/login" element={<AuthPage />} />
              <Route path="/shows/:showId" element={<SeatSelectionPage />} />
              <Route path="/bookings/:bookingId/pay" element={<PaymentPage />} />
              <Route path="/bookings" element={<MyBookingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
