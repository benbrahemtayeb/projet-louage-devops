import { useState } from 'react';
import StatsTab from './admin/StatsTab';
import ReportsTab from './admin/ReportsTab';
import DriversTab from './admin/DriversTab';
import UsersTab from './admin/UsersTab';
import StationsTab from './admin/StationsTab';
import RoutesTab from './admin/RoutesTab';
import VehiclesTab from './admin/VehiclesTab';
import '../css/Panel.css';

const tabs = [
  { id: 'stats', label: 'Statistiques', view: <StatsTab /> },
  { id: 'reports', label: 'Signalements', view: <ReportsTab /> },
  { id: 'drivers', label: 'Chauffeurs', view: <DriversTab /> },
  { id: 'users', label: 'Utilisateurs', view: <UsersTab /> },
  { id: 'stations', label: 'Stations', view: <StationsTab /> },
  { id: 'routes', label: 'Trajets et tarifs', view: <RoutesTab /> },
  { id: 'vehicles', label: 'Véhicules', view: <VehiclesTab /> },
];

export default function Admin() {
  const [active, setActive] = useState('stats');
  return (
    <div className="container panel-page">
      <h1>Administration</h1>
      <p className="panel-sub">Suivez l’activité, traitez les signalements et gérez les stations, les trajets, les véhicules et les comptes.</p>
      <div className="tabs">
        {tabs.map((t) => (
          <button key={t.id} className={t.id === active ? 'tab active' : 'tab'} onClick={() => setActive(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tabs.find((t) => t.id === active)?.view}
    </div>
  );
}
