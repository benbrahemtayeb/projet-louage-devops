import { Route, Routes } from 'react-router-dom';
import './App.css';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import RequireRole from './auth/RequireRole';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Profile from './pages/Profile';
import Admin from './pages/Admin';
import Bookings from './pages/Bookings';
import DriverTrips from './pages/DriverTrips';
import DriverReviewsPage from './pages/DriverReviewsPage';
import DriverHistory from './pages/DriverHistory';
import MyReports from './pages/MyReports';
import Tracking from './pages/Tracking';
import PaymentSuccess from './pages/PaymentSuccess';
import Manager from './pages/Manager'

export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route
            path="/profile"
            element={
              <RequireRole>
                <Profile />
              </RequireRole>
            }
          />
          <Route
            path="/admin"
            element={
              <RequireRole roles={['admin']}>
                <Admin />
              </RequireRole>
            }
          />
          <Route path="/bookings" element={<Bookings />} />
          <Route path="/payment/success" element={<PaymentSuccess />} />
          <Route path="/driver/trips" element={<DriverTrips />} />
          <Route path="/driver/reviews" element={<DriverReviewsPage />} />
          <Route path="/driver/history" element={<DriverHistory />} />
          <Route path="/my-reports" element={<MyReports />} />
          <Route path="/tracking/:id" element={<Tracking />} />
          <Route path="/manager" element={<Manager />} />
        </Routes>
      </main>
      <Footer />
    </>
  );
}