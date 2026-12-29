import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  Camera,
  CreditCard,
  Receipt,
  Check,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { publishProfile } from '../features/auth/AuthProvider.jsx';
import { RoleBadge, UserStatusBadge } from '../components/ui/Badge.jsx';
import Button from '../components/ui/Button.jsx';
import { Card, CardBody, CardHeader } from '../components/ui/Card.jsx';
import { Field, Input, Textarea } from '../components/ui/Field.jsx';
import Modal from '../components/ui/Modal.jsx';
import { ErrorAlert, PageHeader, ProgressBar } from '../components/ui/States.jsx';
import { useToast } from '../components/ui/Toast.jsx';
import { useAuth } from '../hooks/useAuth.js';
import api from '../services/api.js';
import { apiErrorMessage } from '../utils/api-error.js';
import { formatDateTime, initials, resolveAssetUrl } from '../utils/format.js';

const EMPTY_FORM = {
  displayName: '',
  username: '',
  phone: '',
  designation: '',
  organization: '',
  department: '',
  location: '',
  bio: '',
};

function formFromProfile(profile) {
  return {
    displayName: profile?.displayName || '',
    username: profile?.username || '',
    phone: profile?.phone || '',
    designation: profile?.designation || '',
    organization: profile?.organization || '',
    department: profile?.department || '',
    location: profile?.location || '',
    bio: profile?.bio || '',
  };
}

const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const CROP_VIEW = 256;

function PhotoCropper({ file, onCancel, onConfirm, busy, progress }) {
  const [image, setImage] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setImage(img);
    img.onerror = () => setLoadError('This image could not be opened.');
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const baseScale = useMemo(() => {
    if (!image) return 1;
    return Math.max(CROP_VIEW / image.width, CROP_VIEW / image.height);
  }, [image]);

  const draw = useCallback(
    (canvas, scaleFactor) => {
      if (!image || !canvas) return;
      const ctx = canvas.getContext('2d');
      const size = CROP_VIEW * scaleFactor;
      canvas.width = size;
      canvas.height = size;
      ctx.clearRect(0, 0, size, size);
      const w = image.width * baseScale * zoom;
      const h = image.height * baseScale * zoom;
      const x = Math.min(0, Math.max(CROP_VIEW - w, (CROP_VIEW - w) / 2 + offset.x));
      const y = Math.min(0, Math.max(CROP_VIEW - h, (CROP_VIEW - h) / 2 + offset.y));
      ctx.drawImage(image, x * scaleFactor, y * scaleFactor, w * scaleFactor, h * scaleFactor);
    },
    [image, baseScale, zoom, offset]
  );

  useEffect(() => {
    draw(canvasRef.current, window.devicePixelRatio || 1);
  }, [draw]);

  const onPointerDown = (event) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { startX: event.clientX, startY: event.clientY, origin: offset };
  };
  const onPointerMove = (event) => {
    if (!dragRef.current) return;
    const scale = CROP_VIEW / (canvasRef.current?.getBoundingClientRect().width || CROP_VIEW);
    const dx = (event.clientX - dragRef.current.startX) * scale;
    const dy = (event.clientY - dragRef.current.startY) * scale;
    setOffset({ x: dragRef.current.origin.x + dx, y: dragRef.current.origin.y + dy });
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  const confirm = async () => {
    if (!image) return;
    const output = document.createElement('canvas');
    draw(output, 512 / CROP_VIEW);
    output.toBlob(
      (blob) => {
        if (blob) onConfirm(blob);
        else setLoadError('Could not encode this image. Try another photo.');
      },
      'image/jpeg',
      0.9
    );
  };

  return (
    <Modal
      open
      onClose={busy ? undefined : onCancel}
      title="Crop profile photo"
      description="Drag to reposition and use the slider to zoom. The square becomes your circular avatar."
      size="md"
      busy={busy}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={confirm} disabled={busy || !image} loading={busy} icon={Check}>
            Save photo
          </Button>
        </>
      }
    >
      {loadError ? (
        <ErrorAlert message={loadError} />
      ) : (
        <div className="space-y-4">
          <div className="mx-auto w-fit max-w-full rounded-full border border-line bg-surface-muted p-1 shadow-xs">
            <canvas
              ref={canvasRef}
              style={{ width: CROP_VIEW, maxWidth: '100%', height: 'auto', margin: 'auto' }}
              className="block cursor-grab touch-none rounded-full active:cursor-grabbing"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              aria-label="Photo crop preview. Drag to reposition."
              role="img"
            />
          </div>
          <div>
            <label htmlFor="photo-zoom" className="mb-1.5 block text-label font-medium text-fg">
              Zoom
            </label>
            <input
              id="photo-zoom"
              type="range"
              min="1"
              max="3"
              step="0.01"
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              className="w-full accent-primary"
            />
          </div>
          {busy && <ProgressBar value={progress} max={100} label="Uploading photo" showValue />}
        </div>
      )}
    </Modal>
  );
}

export default function ProfilePage() {
  const { profile } = useAuth();
  const { push } = useToast();
  const [form, setForm] = useState(() => formFromProfile(profile));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const [photoFile, setPhotoFile] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoProgress, setPhotoProgress] = useState(0);
  const [photoError, setPhotoError] = useState('');
  const fileRef = useRef(null);

  const [emailModal, setEmailModal] = useState(false);
  const [emailForm, setEmailForm] = useState({ newEmail: '', password: '' });
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailError, setEmailError] = useState('');

  const initial = useMemo(() => formFromProfile(profile), [profile]);
  const dirty = useMemo(
    () => Object.keys(EMPTY_FORM).some((key) => (form[key] || '') !== (initial[key] || '')),
    [form, initial]
  );

  useEffect(() => {
    setForm(formFromProfile(profile));
  }, [profile?.id]);

  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const update = (event) => {
    const { name, value } = event.target;
    const next = name === 'username' ? value.trim().replace(/^@/, '').toLowerCase() : value;
    setForm((current) => ({ ...current, [name]: next }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  };

  const validate = () => {
    const errors = {};
    if (form.displayName.trim().length < 2) errors.displayName = 'Enter at least 2 characters.';
    const username = form.username.trim().toLowerCase();
    if (username && !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) {
      errors.username = 'Use 3–30 characters. Start with a letter or number and use only a–z, 0–9, dots, dashes or underscores.';
    }
    if (form.phone && form.phone.trim().length > 30) errors.phone = 'Phone number is too long.';
    if (form.bio.length > 1000) errors.bio = 'Biography must be 1000 characters or fewer.';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setFormError('');
    if (!validate()) return;
    setSaving(true);
    try {
      const payload = {
        displayName: form.displayName.trim(),
        username: form.username.trim().toLowerCase(),
        phone: form.phone.trim(),
        designation: form.designation.trim(),
        organization: form.organization.trim(),
        department: form.department.trim(),
        location: form.location.trim(),
        bio: form.bio.trim(),
      };
      const { data } = await api.patch('/profile', payload);
      publishProfile(data.user);
      setForm(formFromProfile(data.user));
      push({ tone: 'success', title: 'Profile saved', description: 'Your changes are stored on your account.' });
    } catch (err) {
      const message = apiErrorMessage(err, 'Could not save your profile.');
      if (err.response?.status === 409 && /username/i.test(message)) {
        setFieldErrors({ username: message });
      } else {
        setFormError(message);
      }
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    setForm(formFromProfile(profile));
    setFieldErrors({});
    setFormError('');
  };

  const onPickPhoto = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoError('');
    if (!PHOTO_TYPES.includes(file.type)) {
      setPhotoError('Choose a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoError('The image must be 2 MB or smaller.');
      return;
    }
    setPhotoFile(file);
  };

  const uploadPhoto = async (blob) => {
    setPhotoBusy(true);
    setPhotoProgress(0);
    setPhotoError('');
    try {
      const data = new FormData();
      data.append('photo', blob, 'avatar.jpg');
      const response = await api.post('/profile/photo', data, {
        onUploadProgress: (event) => {
          if (event.total) setPhotoProgress(Math.round((event.loaded / event.total) * 100));
        },
      });
      publishProfile(response.data.user);
      setPhotoFile(null);
      push({ tone: 'success', title: 'Profile photo updated' });
    } catch (err) {
      setPhotoFile(null);
      setPhotoError(apiErrorMessage(err, 'Could not upload the photo.'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const removePhoto = async () => {
    setPhotoBusy(true);
    setPhotoError('');
    try {
      const { data } = await api.delete('/profile/photo');
      publishProfile(data.user);
      push({ tone: 'success', title: 'Profile photo removed' });
    } catch (err) {
      setPhotoError(apiErrorMessage(err, 'Could not remove the photo.'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const submitEmail = async (event) => {
    event.preventDefault();
    setEmailError('');
    setEmailBusy(true);
    try {
      const { data } = await api.post('/profile/security/email', emailForm);
      publishProfile(data.user);
      setEmailModal(false);
      setEmailForm({ newEmail: '', password: '' });
      push({
        tone: 'success',
        title: 'Email address updated',
        description: data.note,
        timeout: 9000,
      });
    } catch (err) {
      setEmailError(apiErrorMessage(err, 'Could not change your email.'));
    } finally {
      setEmailBusy(false);
    }
  };

  const photoURL = profile?.photoURL || '';
  const [photoLoadFailed, setPhotoLoadFailed] = useState(false);
  useEffect(() => {
    setPhotoLoadFailed(false);
  }, [photoURL]);
  const name = profile?.displayName || 'Account';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Manage your photo, personal information and public workspace identity."
        action={
          <>
            <Button as={Link} to="/pricing" icon={CreditCard}>Pricing</Button>
            <Button as={Link} to="/settings?section=billing" variant="secondary" icon={Receipt}>
              Billing &amp; receipts
            </Button>
            <Button as={Link} to="/settings?section=security" variant="secondary" icon={ShieldCheck}>
              Account security
            </Button>
          </>
        }
      />

      {/* Profile hero */}
      <Card className="overflow-hidden">
        <div className="relative h-32 bg-[rgb(var(--sidebar-bg))] sm:h-40">
          <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(80%_120%_at_18%_0%,rgba(56,189,248,0.35),transparent_60%)]" />
            <div className="absolute -bottom-24 left-1/2 h-56 w-[60rem] -translate-x-1/2 rounded-[100%] border-t border-[#7DD3FC]/40 bg-[radial-gradient(closest-side,rgba(2,132,199,0.35),transparent_75%)]" />
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#7DD3FC] to-transparent" />
          </div>
        </div>
        <CardBody className="flex flex-col gap-4 pb-6 sm:flex-row sm:flex-wrap sm:gap-5">
          <div className="relative -mt-16 shrink-0 self-start sm:-mt-[4.5rem]">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-4 border-surface bg-primary-solid text-2xl font-semibold text-on-primary shadow-lg sm:h-28 sm:w-28">
              {photoURL && !photoLoadFailed ? (
                <img
                  src={resolveAssetUrl(photoURL)}
                  alt={`${name} profile photo`}
                  className="h-full w-full object-cover"
                  onError={() => setPhotoLoadFailed(true)}
                />
              ) : (
                initials(name || profile?.email)
              )}
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={photoBusy}
              aria-label="Change profile photo"
              className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-surface text-fg-muted shadow-md transition hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
            >
              {photoBusy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Camera size={14} aria-hidden="true" />}
            </button>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onPickPhoto} />
          </div>

          <div className="min-w-0 flex-1 [overflow-wrap:anywhere] sm:basis-64">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="min-w-0 font-heading text-xl font-bold tracking-[-0.02em] text-fg">{name}</h2>
              <RoleBadge role={profile?.role} />
              <UserStatusBadge status={profile?.status} />
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
              {profile?.username && <span className="font-medium text-primary">@{profile.username}</span>}
              {profile?.designation && (
                <span className="inline-flex min-w-0 items-center gap-1.5 [&>svg]:shrink-0">
                  <Briefcase size={13} aria-hidden="true" />
                  {profile.designation}
                </span>
              )}
              {profile?.organization && (
                <span className="inline-flex min-w-0 items-center gap-1.5 [&>svg]:shrink-0">
                  <Building2 size={13} aria-hidden="true" />
                  {profile.organization}
                </span>
              )}
            </p>
            {profile?.bio && <p className="mt-2 max-w-2xl text-caption leading-relaxed text-fg-muted">{profile.bio}</p>}
          </div>

          <div className="flex flex-wrap gap-2 self-start sm:ml-auto">
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} disabled={photoBusy} icon={Camera}>
              {photoURL ? 'Change photo' : 'Upload photo'}
            </Button>
            {photoURL && (
              <Button variant="danger-ghost" size="sm" onClick={removePhoto} disabled={photoBusy} icon={Trash2}>
                Remove
              </Button>
            )}
          </div>
        </CardBody>
        {photoError && (
          <div className="border-t border-line px-5 py-3">
            <ErrorAlert message={photoError} />
          </div>
        )}
        <div className="border-t border-line bg-surface-muted/60 px-5 py-3 text-caption text-fg-subtle">
          JPG, PNG or WebP · up to 2 MB · cropped to a square before upload · saved to your account.
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Edit form */}
        <Card className="lg:col-span-2">
          <CardHeader
            title="Personal information"
            subtitle="Changes are saved to your account in the database."
            action={
              dirty ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-caption font-medium text-warning">
                  <span className="h-1.5 w-1.5 rounded-full bg-warning" aria-hidden="true" /> Unsaved changes
                </span>
              ) : null
            }
          />
          <CardBody>
            <form onSubmit={saveProfile} className="space-y-5" noValidate>
              {formError && <ErrorAlert message={formError} />}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor="displayName" required error={fieldErrors.displayName}>
                  <Input id="displayName" name="displayName" value={form.displayName} onChange={update} maxLength={80} autoComplete="name" />
                </Field>
                <Field
                  label="Username"
                  htmlFor="username"
                  hint="Use 3–30 characters. Start with a letter or number."
                  error={fieldErrors.username}
                >
                  <Input id="username" name="username" value={form.username} onChange={update} autoCapitalize="none" spellCheck={false} autoComplete="username" placeholder="e.g. priya.sharma" />
                </Field>
                <Field label="Email address" htmlFor="profile-email" hint="Contact your administrator or use account security to change it.">
                  <div className="flex gap-2">
                    <Input id="profile-email" value={profile?.email || ''} readOnly className="bg-surface-muted" />
                    <Button type="button" variant="secondary" size="md" onClick={() => setEmailModal(true)}>
                      Change
                    </Button>
                  </div>
                </Field>
                <Field label="Phone number" htmlFor="phone" error={fieldErrors.phone}>
                  <Input id="phone" name="phone" value={form.phone} onChange={update} maxLength={30} autoComplete="tel" placeholder="+91 98765 43210" icon={Phone} />
                </Field>
                <Field label="Designation" htmlFor="designation">
                  <Input id="designation" name="designation" value={form.designation} onChange={update} maxLength={100} placeholder="Bid Manager" />
                </Field>
                <Field label="Organization" htmlFor="organization">
                  <Input id="organization" name="organization" value={form.organization} onChange={update} maxLength={120} autoComplete="organization" />
                </Field>
                <Field label="Department" htmlFor="department">
                  <Input id="department" name="department" value={form.department} onChange={update} maxLength={100} placeholder="Pre-sales & Proposals" />
                </Field>
                <Field label="Location" htmlFor="location">
                  <Input id="location" name="location" value={form.location} onChange={update} maxLength={120} placeholder="City, Country" icon={MapPin} />
                </Field>
              </div>
              <Field label="Professional biography" htmlFor="bio" hint={`${form.bio.length}/1000 characters`} error={fieldErrors.bio}>
                <Textarea id="bio" name="bio" rows={4} value={form.bio} onChange={update} maxLength={1000} placeholder="Summarise your role, expertise and bid experience." />
              </Field>
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
                <Button type="button" variant="secondary" onClick={cancelEdit} disabled={!dirty || saving}>
                  Cancel
                </Button>
                <Button type="submit" icon={Save} loading={saving} disabled={!dirty}>
                  Save changes
                </Button>
              </div>
            </form>
          </CardBody>
        </Card>

        {/* Account overview */}
        <div className="space-y-6">
          <Card>
            <CardHeader title="Account overview" subtitle="Read-only account metadata" />
            <CardBody>
              <dl className="divide-y divide-line text-sm">
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="flex items-center gap-2 text-fg-muted"><UserRound size={14} aria-hidden="true" /> Role</dt>
                  <dd className="font-medium text-fg">{profile?.role === 'admin' ? 'Administrator' : 'Workspace user'}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="flex items-center gap-2 text-fg-muted"><Mail size={14} aria-hidden="true" /> Email status</dt>
                  <dd>
                    {profile?.emailVerified ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-success"><BadgeCheck size={14} aria-hidden="true" /> Verified</span>
                    ) : (
                      <span className="text-caption text-fg-subtle">Not verified</span>
                    )}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-fg-muted">Member since</dt>
                  <dd className="text-right font-medium text-fg">{formatDateTime(profile?.createdAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-fg-muted">Last sign-in</dt>
                  <dd className="text-right font-medium text-fg">{formatDateTime(profile?.lastLoginAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="flex items-center gap-2 text-fg-muted"><KeyRound size={14} aria-hidden="true" /> Password changed</dt>
                  <dd className="text-right font-medium text-fg">{formatDateTime(profile?.passwordChangedAt)}</dd>
                </div>
              </dl>
              {!profile?.emailVerified && (
                <p className="mt-3 rounded-lg border border-line bg-surface-muted px-3 py-2 text-caption leading-relaxed text-fg-muted">
                  Email verification needs an outgoing mail service. None is configured in this deployment, so addresses are stored unverified.
                </p>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Quick links" />
            <CardBody className="grid gap-2">
              <Button as={Link} to="/settings?section=security" variant="secondary" icon={ShieldCheck} fullWidth className="justify-start">
                Password & sessions
              </Button>
              <Button as={Link} to="/settings?section=notifications" variant="secondary" icon={BadgeCheck} fullWidth className="justify-start">
                Notification preferences
              </Button>
              <Button as={Link} to="/notes" variant="secondary" icon={Save} fullWidth className="justify-start">
                Personal notes
              </Button>
            </CardBody>
          </Card>
        </div>
      </div>

      {photoFile && (
        <PhotoCropper
          file={photoFile}
          busy={photoBusy}
          progress={photoProgress}
          onCancel={() => {
            if (!photoBusy) setPhotoFile(null);
          }}
          onConfirm={uploadPhoto}
        />
      )}

      <Modal
        open={emailModal}
        onClose={emailBusy ? undefined : () => setEmailModal(false)}
        title="Change email address"
        description="Confirm with your current password. Duplicate addresses are rejected."
        icon={Mail}
        busy={emailBusy}
      >
        <form onSubmit={submitEmail} className="space-y-4" noValidate>
          {emailError && <ErrorAlert message={emailError} />}
          <Field label="New email address" htmlFor="newEmail" required>
            <Input
              id="newEmail"
              type="email"
              value={emailForm.newEmail}
              onChange={(event) => setEmailForm((current) => ({ ...current, newEmail: event.target.value }))}
              autoComplete="email"
              required
            />
          </Field>
          <Field label="Current password" htmlFor="emailPassword" required>
            <Input
              id="emailPassword"
              type="password"
              value={emailForm.password}
              onChange={(event) => setEmailForm((current) => ({ ...current, password: event.target.value }))}
              autoComplete="current-password"
              required
            />
          </Field>
          <p className="rounded-lg border border-line bg-surface-muted px-3 py-2 text-caption leading-relaxed text-fg-muted">
            Your account keeps all tenders, notes and bids. The new address is marked unverified because email delivery is not configured.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEmailModal(false)} disabled={emailBusy}>
              Cancel
            </Button>
            <Button type="submit" loading={emailBusy} icon={Check}>
              Update email
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
