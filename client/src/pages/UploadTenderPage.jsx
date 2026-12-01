import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarClock, FileUp, Info } from 'lucide-react';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { Field, Input, Select, Textarea } from '../components/ui/Field.jsx';
import { ErrorAlert, PageHeader } from '../components/ui/States.jsx';
import api from '../services/api.js';
import { apiErrorMessage } from '../utils/api-error.js';

const EMPTY_FORM = {
  title: '',
  referenceNumber: '',
  buyer: '',
  category: '',
  estimatedValue: '',
  currency: 'USD',
  submissionDeadline: '',
  description: '',
};

export default function UploadTenderPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const handleChange = (event) =>
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    if (!form.title.trim()) return setError('Tender title is required.');

    setBusy(true);
    try {
      const response = await api.post('/tenders', {
        title: form.title,
        referenceNumber: form.referenceNumber,
        buyer: form.buyer,
        category: form.category,
        description: form.description,
        estimatedValue: form.estimatedValue === '' ? 0 : Number(form.estimatedValue),
        currency: form.currency,
        submissionDeadline: form.submissionDeadline || undefined,
      });
      const created = response.data?.tender;
      navigate(created?.id ? `/tenders/${created.id}?tab=documents` : '/tenders', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not create the tender.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        to="/tenders"
        className="inline-flex items-center gap-1.5 text-caption text-fg-muted transition hover:text-fg"
      >
        <ArrowLeft size={14} aria-hidden="true" /> Tenders
      </Link>

      <PageHeader
        eyebrow="New record"
        title="Create a tender"
        description="Register the tender metadata first. You will upload the RFP documents on the next screen."
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Tender details" subtitle="Fields marked with * are required" />
          <CardBody>
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {error && <ErrorAlert message={error} />}

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title" htmlFor="title" className="sm:col-span-2" required>
                  <Input
                    id="title"
                    name="title"
                    placeholder="National road maintenance framework"
                    value={form.title}
                    onChange={handleChange}
                    required
                    aria-invalid={Boolean(error) || undefined}
                  />
                </Field>
                <Field label="Reference number" htmlFor="referenceNumber" hint="As printed by the buyer">
                  <Input
                    id="referenceNumber"
                    name="referenceNumber"
                    placeholder="RFP-2026-014"
                    value={form.referenceNumber}
                    onChange={handleChange}
                  />
                </Field>
                <Field label="Buyer / issuing authority" htmlFor="buyer">
                  <Input
                    id="buyer"
                    name="buyer"
                    placeholder="City transport authority"
                    value={form.buyer}
                    onChange={handleChange}
                  />
                </Field>
                <Field label="Category" htmlFor="category" hint="Works, services or supply">
                  <Input
                    id="category"
                    name="category"
                    placeholder="Infrastructure"
                    value={form.category}
                    onChange={handleChange}
                  />
                </Field>
                <Field label="Submission deadline" htmlFor="submissionDeadline">
                  <Input
                    id="submissionDeadline"
                    name="submissionDeadline"
                    type="date"
                    value={form.submissionDeadline}
                    onChange={handleChange}
                  />
                </Field>
                <Field label="Estimated value" htmlFor="estimatedValue" hint="Used for pipeline reporting only">
                  <Input
                    id="estimatedValue"
                    name="estimatedValue"
                    type="number"
                    min="0"
                    step="1000"
                    placeholder="250000"
                    value={form.estimatedValue}
                    onChange={handleChange}
                  />
                </Field>
                <Field label="Currency" htmlFor="currency">
                  <Select id="currency" name="currency" value={form.currency} onChange={handleChange}>
                    {['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'AED'].map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Scope notes" htmlFor="description" className="sm:col-span-2">
                  <Textarea
                    id="description"
                    name="description"
                    rows={4}
                    placeholder="Scope, key deliverables or internal notes about this opportunity."
                    value={form.description}
                    onChange={handleChange}
                  />
                </Field>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
                <Button as={Link} to="/tenders" variant="secondary">
                  Cancel
                </Button>
                <Button type="submit" loading={busy} disabled={busy}>
                  Create tender
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardBody className="space-y-3">
              <span className="inline-flex rounded-lg bg-primary-soft p-2 text-primary">
                <FileUp size={17} aria-hidden="true" />
              </span>
              <h2 className="text-sm font-semibold text-fg">Documents come next</h2>
              <p className="text-caption leading-relaxed text-fg-muted">
                After the tender is created you are taken straight to its document tab, where PDF and DOCX
                files are extracted, sectioned and indexed for requirements and AI search.
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="space-y-2.5 text-caption text-fg-muted">
              <p className="flex items-center gap-2 font-medium text-fg">
                <CalendarClock size={14} aria-hidden="true" /> Deadlines drive the workspace
              </p>
              <p className="leading-relaxed">
                A submission deadline is used for upcoming-deadline tracking and urgency indicators. It is
                not enforced by the platform — submission remains your responsibility.
              </p>
            </CardBody>
          </Card>

          <div className="flex items-start gap-2 rounded-lg border border-info/25 bg-info-soft px-3.5 py-3 text-caption leading-relaxed text-info">
            <Info size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <p>
              Everything you enter here is scoped to your account. Administrators can monitor tenders but
              do not edit them on your behalf.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
