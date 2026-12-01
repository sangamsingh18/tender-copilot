import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  Download,
  FileSearch,
  FileUp,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import Badge, { ProcessingStatusBadge } from '../components/ui/Badge.jsx';
import StructuredRowsEditor from '../components/company/StructuredRowsEditor.jsx';
import Button from '../components/ui/Button.jsx';
import Tabs from '../components/ui/Tabs.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { Field, Input, Select, Textarea } from '../components/ui/Field.jsx';
import { EmptyState, ErrorAlert, LoadingState, PageHeader } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import api from '../services/api.js';
import { apiErrorMessage } from '../utils/api-error.js';
import { formatDateTime } from '../utils/format.js';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'AED'];

const emptyForm = {
  name: '',
  legalName: '',
  registrationNumber: '',
  gstNumber: '',
  panNumber: '',
  address: '',
  country: '',
  yearEstablished: '',
  businessProfile: '',
  expertiseText: '',
  annualTurnover: '',
  currency: 'USD',
  auditedYear: '',
  netWorth: '',
  workforce: '',
  signatoryName: '',
  signatoryDesignation: '',
  signatoryEmail: '',
  signatoryPhone: '',
  experienceText: '',
  certificationsText: '',
  personnelText: '',
  equipmentText: '',
  documentsText: '',
  notes: '',
};

const LIST_FIELDS = {
  experienceText: ['projectName', 'client', 'value', 'currency', 'completionDate', 'description'],
  certificationsText: ['name', 'issuer', 'validUntil'],
  personnelText: ['role', 'count', 'qualification'],
  equipmentText: ['name', 'quantity', 'owned'],
  documentsText: ['name', 'reference'],
};

const LIST_ARRAY = {
  experienceText: 'experience',
  certificationsText: 'certifications',
  personnelText: 'personnel',
  equipmentText: 'equipment',
  documentsText: 'documentsHeld',
};

function listToText(items, fields) {
  return (items || []).map((item) => fields.map((field) => item[field] ?? '').join(' | ')).join('\n');
}

function textToList(text, fields) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((part) => part.trim());
      const row = {};
      fields.forEach((field, index) => {
        if (parts[index] !== undefined && parts[index] !== '') row[field] = parts[index];
      });
      return row;
    });
}

function formFromProfile(profile) {
  return {
    ...emptyForm,
    name: profile?.name || '',
    legalName: profile?.legalName || '',
    registrationNumber: profile?.registrationNumber || '',
    gstNumber: profile?.gstNumber || '',
    panNumber: profile?.panNumber || '',
    address: profile?.address || '',
    country: profile?.country || '',
    yearEstablished: profile?.yearEstablished || '',
    businessProfile: profile?.businessProfile || '',
    expertiseText: (profile?.expertise || []).join(', '),
    annualTurnover: profile?.financials?.annualTurnover ?? '',
    currency: profile?.financials?.currency || 'USD',
    auditedYear: profile?.financials?.auditedYear || '',
    netWorth: profile?.financials?.netWorth ?? '',
    workforce: profile?.workforce ?? '',
    signatoryName: profile?.signatory?.name || '',
    signatoryDesignation: profile?.signatory?.designation || '',
    signatoryEmail: profile?.signatory?.email || '',
    signatoryPhone: profile?.signatory?.phone || '',
    experienceText: listToText(profile?.experience, LIST_FIELDS.experienceText),
    certificationsText: listToText(profile?.certifications, LIST_FIELDS.certificationsText),
    personnelText: listToText(profile?.personnel, LIST_FIELDS.personnelText),
    equipmentText: listToText(profile?.equipment, LIST_FIELDS.equipmentText),
    documentsText: listToText(profile?.documentsHeld, LIST_FIELDS.documentsText),
    notes: profile?.notes || '',
  };
}

function payloadFromForm(form) {
  const payload = {
    name: form.name,
    legalName: form.legalName,
    registrationNumber: form.registrationNumber,
    gstNumber: form.gstNumber,
    panNumber: form.panNumber,
    address: form.address,
    country: form.country,
    yearEstablished: form.yearEstablished,
    businessProfile: form.businessProfile,
    expertise: form.expertiseText
      .split(/[,\n]/)
      .map((value) => value.trim())
      .filter(Boolean),
    financials: {
      annualTurnover: form.annualTurnover === '' ? null : Number(form.annualTurnover),
      currency: form.currency,
      auditedYear: form.auditedYear,
      netWorth: form.netWorth === '' ? null : Number(form.netWorth),
    },
    workforce: form.workforce === '' ? 0 : Number(form.workforce),
    signatory: {
      name: form.signatoryName,
      designation: form.signatoryDesignation,
      email: form.signatoryEmail,
      phone: form.signatoryPhone,
    },
    notes: form.notes,
  };

  Object.entries(LIST_FIELDS).forEach(([formKey, fields]) => {
    const rows = textToList(form[formKey], fields).map((row) => {
      const copy = { ...row };
      if (formKey === 'experienceText') {
        if (copy.value !== undefined) copy.value = Number(copy.value) || 0;
        if (copy.currency) copy.currency = copy.currency.toUpperCase();
      }
      if (formKey === 'personnelText' && copy.count !== undefined) copy.count = Number(copy.count) || 1;
      if (formKey === 'equipmentText') {
        if (copy.quantity !== undefined) copy.quantity = Number(copy.quantity) || 0;
        if (copy.owned !== undefined) copy.owned = !/^(no|false|leased|rented)$/i.test(copy.owned);
      }
      return copy;
    });
    payload[LIST_ARRAY[formKey]] = rows;
  });

  return payload;
}

export default function CompanyKnowledgePage() {
  const { push } = useToast();
  const [profiles, setProfiles] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [profile, setProfile] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [uploading, setUploading] = useState(false);
  const uploadRef = useRef(null);
  const [confirm, setConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState([]);
  const [tab, setTab] = useState('profile');

  const loadProfiles = useCallback(async ({ keepSelection = true } = {}) => {
    const response = await api.get('/company-profiles');
    const items = response.data?.items || [];
    setProfiles(items);
    setSelectedId((current) => {
      if (keepSelection && current && items.some((item) => item.id === current)) return current;
      return items[0]?.id || '';
    });
    return items;
  }, []);

  const loadProfile = useCallback(async (id, { silent = false } = {}) => {
    if (!id) {
      setProfile(null);
      setDocuments([]);
      setForm(emptyForm);
      return null;
    }
    if (!silent) setLoading(true);
    try {
      const response = await api.get(`/company-profiles/${id}`);
      setProfile(response.data?.profile || null);
      setDocuments(response.data?.documents || []);
      setError('');
      return response.data;
    } catch (err) {
      setError(apiErrorMessage(err));
      return null;
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfiles()
      .catch((err) => setError(apiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [loadProfiles]);

  useEffect(() => {
    loadProfile(selectedId).then((data) => {
      if (data?.profile) setForm(formFromProfile(data.profile));
    });
  }, [selectedId, loadProfile]);

  useEffect(() => {
    if (!documents.some((document) => ['pending', 'processing'].includes(document.processingStatus))) return undefined;
    const timer = setInterval(() => loadProfile(selectedId, { silent: true }), 3000);
    return () => clearInterval(timer);
  }, [documents, selectedId, loadProfile]);

  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  const createProfile = async (event) => {
    event.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const response = await api.post('/company-profiles', { name: newName.trim() });
      push({ tone: 'success', title: 'Company profile created' });
      setNewName('');
      const items = await loadProfiles({ keepSelection: false });
      setSelectedId(response.data?.profile?.id || items[0]?.id || '');
    } catch (err) {
      push({ tone: 'error', title: 'Could not create the profile', description: apiErrorMessage(err) });
    } finally {
      setCreating(false);
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    if (!selectedId) return;
    setSaving(true);
    try {
      await api.patch(`/company-profiles/${selectedId}`, payloadFromForm(form));
      push({ tone: 'success', title: 'Company knowledge saved' });
      await loadProfiles();
      await loadProfile(selectedId, { silent: true });
    } catch (err) {
      push({ tone: 'error', title: 'Could not save', description: apiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const uploadDocuments = async (event) => {
    event.preventDefault();
    const files = uploadRef.current?.files;
    if (!files?.length) return;
    const data = new FormData();
    Array.from(files).forEach((file) => data.append('files', file));
    setUploading(true);
    try {
      const response = await api.post(`/company-profiles/${selectedId}/documents`, data, {
        timeout: 120000,
      });
      const failed = response.data?.errors || [];
      push({
        tone: failed.length ? 'info' : 'success',
        title: `${response.data?.documents?.length || 0} document(s) queued for processing`,
        description: failed.length ? failed[0]?.error : 'Text is extracted, indexed and cited as evidence.',
      });
      if (uploadRef.current) uploadRef.current.value = '';
      await loadProfile(selectedId, { silent: true });
      await loadProfiles();
    } catch (err) {
      push({ tone: 'error', title: 'Upload failed', description: apiErrorMessage(err) });
    } finally {
      setUploading(false);
    }
  };

  const searchKnowledge = async (event) => {
    event.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const response = await api.get(`/company-profiles/${selectedId}/evidence`, {
        params: { query, limit: 8 },
      });
      setResults(response.data?.results || []);
    } catch (err) {
      push({ tone: 'error', title: 'Search failed', description: apiErrorMessage(err) });
    } finally {
      setSearching(false);
    }
  };

  const downloadDocument = async (document) => {
    try {
      const response = await api.get(`/documents/${document.id}/download`, {
        responseType: 'blob',
        timeout: 120000,
      });
      const url = URL.createObjectURL(response.data);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = document.originalName;
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      push({ tone: 'error', title: 'Download failed', description: apiErrorMessage(err) });
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      if (confirm.type === 'profile') {
        await api.delete(`/company-profiles/${confirm.id}`);
        push({ tone: 'success', title: 'Company profile deleted' });
        setSelectedId('');
        await loadProfiles({ keepSelection: false });
      } else {
        await api.delete(`/company-profiles/${selectedId}/documents/${confirm.id}`);
        push({ tone: 'success', title: 'Company document deleted' });
        await loadProfile(selectedId, { silent: true });
        await loadProfiles();
      }
    } catch (err) {
      push({ tone: 'error', title: 'Delete failed', description: apiErrorMessage(err) });
    } finally {
      setDeleting(false);
      setConfirm(null);
    }
  };

  if (loading && !profiles.length && !error) return <LoadingState label="Loading company knowledge…" />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Knowledge base"
        title="Company knowledge"
        description="The facts, certificates and past performance that bid generation is allowed to use. Nothing is inferred from a tender."
        action={
          <Button as={Link} to="/tenders" variant="secondary">
            Back to tenders
          </Button>
        }
      />

      {error && <ErrorAlert message={error} onRetry={() => loadProfile(selectedId)} />}

      {!profiles.length ? (
        <Card>
          <CardHeader title="Create your company profile" subtitle="Nothing is inferred from a tender — you enter the facts once." />
          <CardBody>
            <form onSubmit={createProfile} className="flex flex-wrap items-end gap-3">
              <Field label="Company name" htmlFor="new-company-name" className="min-w-[260px] flex-1">
                <Input
                  id="new-company-name"
                  value={newName}
                  onChange={(event) => setNewName(event.target.value)}
                  placeholder="e.g. Northline Systems Pvt Ltd"
                  required
                />
              </Field>
              <Button type="submit" icon={Plus} loading={creating} disabled={!newName.trim()}>
                Create profile
              </Button>
            </form>
          </CardBody>
        </Card>
      ) : (
                    <div className="grid gap-6 xl:grid-cols-[260px_1fr]">
          <div className="space-y-4">
            <Card>
              <CardHeader
                title="Profiles"
                action={
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={RefreshCw}
                    onClick={() => loadProfile(selectedId, { silent: true })}
                  >
                    Refresh
                  </Button>
                }
              />
              <div className="space-y-1 p-2">
                {profiles.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                      selectedId === item.id ? 'bg-primary text-white' : 'text-fg hover:bg-bg-subtle'
                    }`}
                  >
                    <Building2 size={15} className="mt-0.5 shrink-0" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{item.name}</span>
                      <span className={`block text-[11px] ${selectedId === item.id ? 'text-white/60' : 'text-fg-subtle'}`}>
                        {item.documentCount || 0} document{item.documentCount === 1 ? '' : 's'} · {item.processedDocuments || 0} processed
                      </span>
                    </span>
                  </button>
                ))}
              </div>
              <div className="border-t border-line p-3">
                <form onSubmit={createProfile} className="flex gap-2">
                  <Input
                    value={newName}
                    onChange={(event) => setNewName(event.target.value)}
                    placeholder="New company name"
                    aria-label="New company name"
                  />
                  <Button type="submit" size="sm" icon={Plus} loading={creating} disabled={!newName.trim()}>
                    Add
                  </Button>
                </form>
              </div>
            </Card>

            {profile && (
              <Card>
                <CardBody className="space-y-1 text-xs text-fg-muted">
                  <p>Created {formatDateTime(profile.createdAt)}</p>
                  <p>Updated {formatDateTime(profile.updatedAt)}</p>
                  <p>{profile.isDefault ? 'Default profile for new bids' : 'Available to select when generating a bid'}</p>
                  <button
                    type="button"
                    className="mt-2 flex items-center gap-1.5 text-danger hover:text-danger"
                    onClick={() => setConfirm({ type: 'profile', id: profile.id, name: profile.name })}
                  >
                    <Trash2 size={13} /> Delete profile
                  </button>
                </CardBody>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            {!profile ? (
              <LoadingState label="Loading profile…" />
            ) : (
              <>
                <Tabs
                  tabs={[
                    { key: 'profile', label: 'Company profile' },
                    { key: 'documents', label: 'Documents', count: documents.length },
                    { key: 'evidence', label: 'Evidence search' },
                  ]}
                  value={tab}
                  onChange={setTab}
                  aria-label="Company knowledge sections"
                />

                {tab === 'profile' && (
                <Card>
                  <CardHeader
                    title={profile.name}
                    subtitle="Recorded facts are used verbatim; any field left blank becomes a placeholder in the bid."
                    action={
                      <Button type="submit" form="company-profile-form" icon={Save} loading={saving}>
                        Save profile
                      </Button>
                    }
                  />
                  <CardBody>
                    <form id="company-profile-form" onSubmit={saveProfile} className="space-y-5">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Company name" htmlFor="company-name">
                          <Input id="company-name" name="name" value={form.name} onChange={change} required />
                        </Field>
                        <Field label="Legal name" htmlFor="company-legal">
                          <Input id="company-legal" name="legalName" value={form.legalName} onChange={change} />
                        </Field>
                        <Field label="Registration number" htmlFor="company-registration">
                          <Input id="company-registration" name="registrationNumber" value={form.registrationNumber} onChange={change} />
                        </Field>
                        <Field label="GST / tax number" htmlFor="company-gst">
                          <Input id="company-gst" name="gstNumber" value={form.gstNumber} onChange={change} />
                        </Field>
                        <Field label="PAN / company ID" htmlFor="company-pan">
                          <Input id="company-pan" name="panNumber" value={form.panNumber} onChange={change} />
                        </Field>
                        <Field label="Year established" htmlFor="company-year">
                          <Input id="company-year" name="yearEstablished" value={form.yearEstablished} onChange={change} />
                        </Field>
                        <Field label="Country" htmlFor="company-country">
                          <Input id="company-country" name="country" value={form.country} onChange={change} />
                        </Field>
                        <Field label="Workforce" htmlFor="company-workforce">
                          <Input id="company-workforce" name="workforce" type="number" min="0" value={form.workforce} onChange={change} />
                        </Field>
                        <Field label="Registered address" htmlFor="company-address" className="sm:col-span-2">
                          <Input id="company-address" name="address" value={form.address} onChange={change} />
                        </Field>
                        <Field
                          label="Areas of expertise"
                          htmlFor="company-expertise"
                          hint="Comma separated, e.g. signalling design, SCADA integration"
                          className="sm:col-span-2"
                        >
                          <Input id="company-expertise" name="expertiseText" value={form.expertiseText} onChange={change} />
                        </Field>
                        <Field label="Business profile" htmlFor="company-business" className="sm:col-span-2">
                          <Textarea id="company-business" name="businessProfile" rows={3} value={form.businessProfile} onChange={change} />
                        </Field>
                      </div>

                      <div>
                        <p className="mb-2 text-sm font-semibold text-fg">Financials</p>
                        <div className="grid gap-4 sm:grid-cols-4">
                          <Field label="Annual turnover" htmlFor="company-turnover">
                            <Input id="company-turnover" name="annualTurnover" type="number" min="0" value={form.annualTurnover} onChange={change} />
                          </Field>
                          <Field label="Currency" htmlFor="company-currency">
                            <Select id="company-currency" name="currency" value={form.currency} onChange={change}>
                              {CURRENCIES.map((code) => (
                                <option key={code} value={code}>
                                  {code}
                                </option>
                              ))}
                            </Select>
                          </Field>
                          <Field label="Audited year" htmlFor="company-audited">
                            <Input id="company-audited" name="auditedYear" value={form.auditedYear} onChange={change} />
                          </Field>
                          <Field label="Net worth" htmlFor="company-networth">
                            <Input id="company-networth" name="netWorth" type="number" min="0" value={form.netWorth} onChange={change} />
                          </Field>
                        </div>
                      </div>

                      <div>
                        <p className="mb-1 text-sm font-semibold text-fg">Authorised signatory</p>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Name" htmlFor="company-signatory">
                            <Input id="company-signatory" name="signatoryName" value={form.signatoryName} onChange={change} />
                          </Field>
                          <Field label="Designation" htmlFor="company-designation">
                            <Input id="company-designation" name="signatoryDesignation" value={form.signatoryDesignation} onChange={change} />
                          </Field>
                          <Field label="Email" htmlFor="company-signatory-email">
                            <Input id="company-signatory-email" name="signatoryEmail" type="email" value={form.signatoryEmail} onChange={change} />
                          </Field>
                          <Field label="Phone" htmlFor="company-signatory-phone">
                            <Input id="company-signatory-phone" name="signatoryPhone" value={form.signatoryPhone} onChange={change} />
                          </Field>
                        </div>
                      </div>

                      <div className="grid gap-4 lg:grid-cols-2">
                        <StructuredRowsEditor
                          id="company-experience"
                          title="Past experience"
                          description="Completed projects that prove relevant capability. Used as bid evidence."
                          className="lg:col-span-2"
                          value={form.experienceText}
                          onChange={(next) => setForm((current) => ({ ...current, experienceText: next }))}
                          fields={[
                            { key: 'projectName', label: 'Project', placeholder: 'Metro signalling upgrade' },
                            { key: 'client', label: 'Client', placeholder: 'Metro Transit Authority' },
                            { key: 'value', label: 'Value', type: 'number', placeholder: '1200000' },
                            { key: 'currency', label: 'Currency', placeholder: 'USD' },
                            { key: 'completionDate', label: 'Completed', placeholder: '2024-06' },
                            { key: 'description', label: 'Scope', placeholder: 'Design and commissioning' },
                          ]}
                        />
                        <StructuredRowsEditor
                          id="company-certifications"
                          title="Certifications"
                          description="Certificates the bid is allowed to reference, with validity dates."
                          className="lg:col-span-2"
                          value={form.certificationsText}
                          onChange={(next) => setForm((current) => ({ ...current, certificationsText: next }))}
                          fields={[
                            { key: 'name', label: 'Certificate', placeholder: 'ISO 27001' },
                            { key: 'issuer', label: 'Issuer', placeholder: 'BSI' },
                            { key: 'validUntil', label: 'Valid until', placeholder: '2027-03' },
                          ]}
                        />
                        <StructuredRowsEditor
                          id="company-personnel"
                          title="Key personnel"
                          description="Roles and qualifications available to deliver the contract."
                          value={form.personnelText}
                          onChange={(next) => setForm((current) => ({ ...current, personnelText: next }))}
                          fields={[
                            { key: 'role', label: 'Role', placeholder: 'Signalling engineer' },
                            { key: 'count', label: 'Count', type: 'number', placeholder: '4' },
                            { key: 'qualification', label: 'Qualification', placeholder: 'IRSE licence' },
                          ]}
                        />
                        <StructuredRowsEditor
                          id="company-equipment"
                          title="Equipment"
                          description="Plant, tools or systems you own or lease."
                          value={form.equipmentText}
                          onChange={(next) => setForm((current) => ({ ...current, equipmentText: next }))}
                          fields={[
                            { key: 'name', label: 'Equipment', placeholder: 'Test rig' },
                            { key: 'quantity', label: 'Quantity', type: 'number', placeholder: '2' },
                            { key: 'owned', label: 'Owned', placeholder: 'yes' },
                          ]}
                        />
                        <StructuredRowsEditor
                          id="company-documents"
                          title="Documents held"
                          description="Registration papers, policies and licences available on request."
                          className="lg:col-span-2"
                          value={form.documentsText}
                          onChange={(next) => setForm((current) => ({ ...current, documentsText: next }))}
                          fields={[
                            { key: 'name', label: 'Document', placeholder: 'Tax registration' },
                            { key: 'reference', label: 'Reference', placeholder: 'REG-2021-88' },
                          ]}
                        />
                        <Field label="Internal notes" htmlFor="company-notes" className="lg:col-span-2" hint="Never used in bids — notes for your team only.">
                          <Textarea id="company-notes" name="notes" rows={2} value={form.notes} onChange={change} />
                        </Field>
                      </div>

                      <div className="flex justify-end">
                        <Button type="submit" icon={Save} loading={saving}>
                          Save profile
                        </Button>
                      </div>
                    </form>
                  </CardBody>
                </Card>
                )}

                {tab === 'documents' && (
                <Card>
                  <CardHeader
                    title="Supporting documents"
                    subtitle="PDF or DOCX certificates, completion certificates and policies are extracted and cited as evidence."
                    action={<Badge tone="neutral">{documents.length} stored</Badge>}
                  />
                  <CardBody className="space-y-4">
                    <form onSubmit={uploadDocuments} className="flex flex-wrap items-end gap-3">
                      <Field label="Add company documents" htmlFor="company-documents-file" className="min-w-[260px] flex-1">
                        <input
                          ref={uploadRef}
                          id="company-documents-file"
                          type="file"
                          accept=".pdf,.docx"
                          multiple
                          className="block w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-fg file:mr-3 file:rounded-md file:border-0 file:bg-bg-subtle file:px-3 file:py-1 file:text-xs file:font-medium file:text-fg"
                        />
                      </Field>
                      <Button type="submit" icon={FileUp} loading={uploading}>
                        Upload
                      </Button>
                    </form>

                    {documents.length ? (
                      <ul className="divide-y divide-line rounded-lg border border-line">
                        {documents.map((document) => (
                          <li key={document.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-fg">{document.originalName}</p>
                              <p className="text-[11px] text-fg-muted">
                                {document.pageCount || 0} pages · uploaded {formatDateTime(document.uploadedAt)}
                                {document.processingError ? ` · ${document.processingError}` : ''}
                              </p>
                            </div>
                            <ProcessingStatusBadge status={document.processingStatus} />
                            <button
                              type="button"
                              aria-label="Download document"
                              className="rounded p-1.5 text-fg-muted hover:bg-bg-subtle"
                              onClick={() => downloadDocument(document)}
                            >
                              <Download size={15} />
                            </button>
                            <button
                              type="button"
                              aria-label="Delete document"
                              className="rounded p-1.5 text-fg-muted hover:bg-danger-soft hover:text-danger"
                              onClick={() => setConfirm({ type: 'document', id: document.id, name: document.originalName })}
                            >
                              <Trash2 size={15} />
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <EmptyState
                        icon={FileSearch}
                        title="No company documents yet"
                        description="Upload certificates and past-performance evidence to make bid citations stronger."
                      />
                    )}
                  </CardBody>
                </Card>
                )}

                {tab === 'evidence' && (
                <Card>
                  <CardHeader title="Test your knowledge base" subtitle="Search what the bid generator can retrieve from these documents." />
                  <CardBody className="space-y-4">
                    <form onSubmit={searchKnowledge} className="flex flex-wrap gap-2">
                      <Input
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="e.g. ISO certification, metro signalling experience"
                        aria-label="Search company knowledge"
                        className="min-w-[240px] flex-1"
                      />
                      <Button type="submit" icon={Search} loading={searching} disabled={!query.trim()}>
                        Search
                      </Button>
                    </form>
                    {results.length ? (
                      <ul className="space-y-2">
                        {results.map((row, index) => (
                          <li key={`${row.documentId}-${row.pageStart}-${index}`} className="rounded-lg border border-line px-3 py-2">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-fg-muted">
                              <CheckCircle2 size={13} className="text-primary" />
                              <Link to={`/documents/${row.documentId}`} className="font-medium text-primary hover:text-primary">
                                {row.documentName}
                              </Link>
                              <span>page {row.pageStart}{row.pageEnd > row.pageStart ? `–${row.pageEnd}` : ''}</span>
                              {row.sectionTitle && <span>· {row.sectionTitle}</span>}
                            </div>
                            <p className="mt-1 line-clamp-3 text-xs text-fg">{row.text}</p>
                          </li>
                        ))}
                      </ul>
                    ) : query && !searching ? (
                      <p className="text-xs text-fg-muted">
                        No matching passage was found. Try a broader term or upload the supporting document.
                      </p>
                    ) : null}
                  </CardBody>
                </Card>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        busy={deleting}
        title={confirm?.type === 'profile' ? 'Delete this company profile?' : 'Delete this company document?'}
        description={
          confirm?.type === 'profile'
            ? `"${confirm?.name ?? ''}", its documents, pages and index entries will be removed. Existing bids keep their generated text and snapshots.`
            : `"${confirm?.name ?? ''}" and its extracted pages and index entries will be removed.`
        }
        confirmLabel="Delete"
        onCancel={() => setConfirm(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
