import { Link, useLocation } from 'react-router-dom';
import PageHero from '../../components/marketing/PageHero.jsx';
import { guides } from '../../data/guides.js';

export default function GuidePage() {
  const { pathname } = useLocation();
  const guide = guides.find(item => item.path === pathname.toLowerCase().replace(/\/+$/, ''));
  return (
    <article>
      <PageHero eyebrow={guide.path === '/support' ? 'Support' : 'Bid team guide'} title={guide.label} description={guide.summary} />
      <div className="mx-auto max-w-3xl space-y-9 px-5 py-14">
        {guide.steps.map(([title, body]) => (
          <section key={title}>
            <h2 className="font-display text-2xl font-bold text-fg">{title}</h2>
            <p className="mt-3 leading-7 text-fg-muted">{body}</p>
          </section>
        ))}
        <nav aria-label="Related pages" className="flex flex-wrap gap-6 border-t border-line pt-6 font-semibold text-accent underline">
          <Link to={guide.next}>{guide.link}</Link>
          <Link to="/how-it-works">See the tender workflow</Link>
          <Link to="/faq">Read the FAQ</Link>
        </nav>
      </div>
    </article>
  );
}
