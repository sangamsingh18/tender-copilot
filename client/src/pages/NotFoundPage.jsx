import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import BrandMark from '../components/BrandMark.jsx';
import Button from '../components/ui/Button.jsx';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 text-center">
      <BrandMark variant="mark" size={44} />
      <p className="mt-5 font-mono text-caption font-medium text-primary">404</p>
      <h1 className="mt-1.5 text-h1 text-fg">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-fg-muted">
        The page you are looking for does not exist or has moved.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Button as={Link} to="/" icon={ArrowLeft}>
          Back to BidQuiver
        </Button>
        <Button as={Link} to="/dashboard" variant="secondary">
          Open workspace
        </Button>
      </div>
    </div>
  );
}
