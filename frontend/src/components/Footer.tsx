import { FaMapMarkerAlt, FaTaxi } from 'react-icons/fa';
import '../css/Footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <div className="footer-logo">
            <FaTaxi /> Louagi
          </div>
          <p>
            La plateforme qui simplifie le voyage en louage : places disponibles,
            réservation et suivi en direct.
          </p>
        </div>

        <div>
          <h4>Navigation</h4>
          <a href="/#louages">Louages</a>
          <a href="/#carte">Carte</a>
          <a href="/#comment">Comment ça marche</a>
        </div>

        <div>
          <h4>Compte</h4>
          <a href="/login">Connexion</a>
          <a href="/register">Inscription</a>
          <a href="/register">Devenir chauffeur</a>
        </div>

        <div>
          <h4>Projet</h4>
          <p className="footer-line">
            <FaMapMarkerAlt /> Tunisie
          </p>
        </div>
      </div>
      <div className="footer-bottom">
      © Louagi | Tous droits réservés.
      </div>
    </footer>
  );
}
