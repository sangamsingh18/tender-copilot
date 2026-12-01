import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import Button from '../components/ui/Button.jsx';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-muted px-4 text-center">
      <span className="rounded-full bg-surface-muted p-4 text-fg-muted">
        <Compass size={26} />
      </span>
      <h1 className="mt-4 text-2xl font-semibold text-fg">Page not found</h1>
      <p className="mt-1 max-w-sm text-sm text-fg-muted">
        The page you are looking for does not exist or has moved.
      </p>
      <Button as={Link} to="/" className="mt-6">
        Back to dashboard
      </Button>
    </div>
  );
}
