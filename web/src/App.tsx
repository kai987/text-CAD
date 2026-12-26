import { lazy, Suspense } from 'react';
import { bridgeId } from './bridge-copy';
import { isLandmarkId } from './landmark-copy';
import { templeId } from './temple-model';

const ResidentialApp = lazy(() => import('./ResidentialApp'));
const RiverPage = lazy(() => import('./RiverPage'));
const LandmarkPage = lazy(() => import('./LandmarkPage'));
const TemplePage = lazy(() => import('./TemplePage'));
const BridgePage = lazy(() => import('./BridgePage'));

function SelectedModel() {
  const id = new URLSearchParams(location.search).get('model');
  if (id === templeId) return <TemplePage />;
  if (id === bridgeId) return <BridgePage />;
  if (id === 'river') return <RiverPage />;
  if (isLandmarkId(id)) return <LandmarkPage key={id} model={id} />;
  return <ResidentialApp />;
}

export default function App() {
  return <Suspense fallback={<p role="status">text-CAD</p>}><SelectedModel /></Suspense>;
}
