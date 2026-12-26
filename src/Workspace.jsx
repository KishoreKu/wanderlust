import { BrowserRouter } from 'react-router-dom';
import { Assistant } from './pages/Assistant';
import { CanonicalTag } from './components/CanonicalTag';

export default function Workspace({ initialQuery, auth }) {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <CanonicalTag />
      <Assistant initialQuery={initialQuery} auth={auth} />
    </BrowserRouter>
  );
}
