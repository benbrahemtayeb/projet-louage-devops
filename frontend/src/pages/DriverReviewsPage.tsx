import RequireRole from '../auth/RequireRole';
import DriverReviews from '../components/DriverReviews';
import '../css/Panel.css';

export default function DriverReviewsPage() {
  return (
    <RequireRole roles={['driver']}>
      <div className="container panel-page">
        <h1>Mes avis</h1>
        <p className="panel-sub">Votre note moyenne et les commentaires laissés par les passagers après leurs trajets.</p>
        <DriverReviews />
      </div>
    </RequireRole>
  );
}
