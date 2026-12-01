import { useEffect, useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Info, Plus, Save, Trash2 } from 'lucide-react';
import Badge from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import { Field, Input, Select } from '../ui/Field.jsx';
import { useToast } from '../ui/Toast.jsx';
import api from '../../services/api.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import { cn } from '../../utils/cn.js';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'INR', 'AUD', 'CAD', 'AED'];
const UNITS = ['lot', 'unit', 'hour', 'day', 'month', 'km', 'set', 'year'];

const emptyItem = () => ({
  description: '',
  quantity: '1',
  unit: 'lot',
  unitPrice: '',
  taxRate: '0',
  additionalCharges: '0',
  discount: '0',
});

function toDraft(proposal) {
  return (proposal?.items || []).map((item) => ({
    description: item.description || '',
    quantity: String(item.quantity ?? '1'),
    unit: item.unit || 'lot',
    unitPrice: String(item.unitPrice ?? ''),
    taxRate: String(item.taxRate ?? '0'),
    additionalCharges: String(item.additionalCharges ?? '0'),
    discount: String(item.discount ?? '0'),
  }));
}

const numeric = (value) => value !== '' && Number.isFinite(Number(value));

function validateRow(item) {
  const errors = {};
  if (!String(item.description || '').trim()) errors.description = 'Description is required.';
  if (!numeric(item.quantity) || Number(item.quantity) <= 0) errors.quantity = 'Quantity must be greater than 0.';
  if (!numeric(item.unitPrice) || Number(item.unitPrice) < 0) errors.unitPrice = 'Enter a unit price.';
  if (!numeric(item.taxRate) || Number(item.taxRate) < 0 || Number(item.taxRate) > 100)
    errors.taxRate = 'Tax must be between 0 and 100.';
  return errors;
}

function CellError({ message }) {
  if (!message) return null;
  return <p className="mt-1 text-[10px] leading-tight text-danger">{message}</p>;
}

export default function BidFinancialBuilder({ generationId, proposal, locked, onSaved }) {
  const { push } = useToast();
  const [currency, setCurrency] = useState(proposal?.currency || 'USD');
  const [status, setStatus] = useState(proposal?.status || 'draft');
  const [items, setItems] = useState(() => (proposal?.items?.length ? toDraft(proposal) : [emptyItem()]));
  const [totals, setTotals] = useState(proposal?.totals || null);
  const [serverItems, setServerItems] = useState(proposal?.items || []);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  useEffect(() => {
    setCurrency(proposal?.currency || 'USD');
    setStatus(proposal?.status || 'draft');
    setItems(proposal?.items?.length ? toDraft(proposal) : [emptyItem()]);
    setTotals(proposal?.totals || null);
    setServerItems(proposal?.items || []);
    setShowErrors(false);
  }, [proposal]);

  const update = (index, key, value) =>
    setItems((current) =>
      current.map((item, position) => (position === index ? { ...item, [key]: value } : item))
    );

  const errors = useMemo(() => items.map(validateRow), [items]);
  const invalidCount = errors.filter((row) => Object.keys(row).length).length;
  const dirty = useMemo(() => {
    const current = JSON.stringify(items);
    const saved = JSON.stringify(toDraft({ items: serverItems }));
    return current !== saved || currency !== (proposal?.currency || 'USD');
  }, [items, serverItems, currency, proposal?.currency]);

  const save = async (nextStatus = status) => {
    if (invalidCount) {
      setShowErrors(true);
      push({
        tone: 'error',
        title: 'Fix the highlighted rows',
        description: `${invalidCount} line item${invalidCount === 1 ? '' : 's'} need attention before saving.`,
      });
      return;
    }
    setSaving(true);
    setConfirming(nextStatus === 'confirmed');
    try {
      const response = await api.put(`/bid-generations/${generationId}/financial-proposal`, {
        currency,
        status: nextStatus,
        items,
        additionalCharges: '0',
        discount: '0',
      });
      const saved = response.data?.proposal;
      setTotals(saved?.totals || null);
      setServerItems(saved?.items || []);
      setStatus(saved?.status || nextStatus);
      setShowErrors(false);
      push({
        tone: 'success',
        title: nextStatus === 'confirmed' ? 'Pricing confirmed' : 'Financial proposal saved',
        description: 'Totals are recalculated on the server in decimal minor units.',
      });
      onSaved?.();
    } catch (err) {
      push({ tone: 'error', title: 'Could not save the proposal', description: apiErrorMessage(err) });
    } finally {
      setSaving(false);
      setConfirming(false);
    }
  };

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-h3 text-fg">Line items</h3>
            <p className="mt-0.5 text-caption text-fg-muted">
              Quantities and prices are sent to the server; totals are never computed here.
            </p>
          </div>
          <Badge tone={status === 'confirmed' ? 'success' : 'warning'} dot>
            {status === 'confirmed' ? 'Confirmed by the user' : 'Draft — not confirmed'}
          </Badge>
        </div>

        <div className="scroll-x rounded-xl border border-line">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-surface-muted">
              <tr className="text-left">
                <th scope="col" className="px-3 py-2 text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">
                  Description
                </th>
                <th scope="col" className="w-20 px-2 py-2 text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">
                  Qty
                </th>
                <th scope="col" className="w-24 px-2 py-2 text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">
                  Unit
                </th>
                <th scope="col" className="w-32 px-2 py-2 text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">
                  Unit price
                </th>
                <th scope="col" className="w-20 px-2 py-2 text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">
                  Tax %
                </th>
                <th scope="col" className="w-24 px-2 py-2 text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">
                  Charges
                </th>
                <th scope="col" className="w-24 px-2 py-2 text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">
                  Discount
                </th>
                <th scope="col" className="w-32 px-2 py-2 text-right text-eyebrow uppercase tracking-[0.06em] text-fg-subtle">
                  Line total
                </th>
                <th scope="col" className="w-10 px-2 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((item, index) => {
                const rowErrors = showErrors ? errors[index] : {};
                const saved = serverItems[index];
                return (
                  <tr key={index} className="align-top">
                    <td className="px-3 py-2">
                      <Input
                        value={item.description}
                        disabled={locked}
                        placeholder="Billable item"
                        aria-label={`Item ${index + 1} description`}
                        aria-invalid={Boolean(rowErrors.description) || undefined}
                        onChange={(event) => update(index, 'description', event.target.value)}
                        className={cn('h-9 py-1.5 text-caption', rowErrors.description && 'border-danger')}
                      />
                      <CellError message={rowErrors.description} />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        value={item.quantity}
                        disabled={locked}
                        inputMode="decimal"
                        aria-label={`Item ${index + 1} quantity`}
                        aria-invalid={Boolean(rowErrors.quantity) || undefined}
                        onChange={(event) => update(index, 'quantity', event.target.value)}
                        className={cn('h-9 py-1.5 text-caption tabular', rowErrors.quantity && 'border-danger')}
                      />
                      <CellError message={rowErrors.quantity} />
                    </td>
                    <td className="px-2 py-2">
                      <Select
                        value={item.unit}
                        disabled={locked}
                        aria-label={`Item ${index + 1} unit`}
                        onChange={(event) => update(index, 'unit', event.target.value)}
                        className="h-9 py-1.5 text-caption"
                      >
                        {UNITS.map((unit) => (
                          <option key={unit} value={unit}>
                            {unit}
                          </option>
                        ))}
                      </Select>
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        value={item.unitPrice}
                        disabled={locked}
                        inputMode="decimal"
                        placeholder="0.00"
                        aria-label={`Item ${index + 1} unit price`}
                        aria-invalid={Boolean(rowErrors.unitPrice) || undefined}
                        onChange={(event) => update(index, 'unitPrice', event.target.value)}
                        className={cn('h-9 py-1.5 text-caption tabular', rowErrors.unitPrice && 'border-danger')}
                      />
                      <CellError message={rowErrors.unitPrice} />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        value={item.taxRate}
                        disabled={locked}
                        inputMode="decimal"
                        aria-label={`Item ${index + 1} tax rate`}
                        aria-invalid={Boolean(rowErrors.taxRate) || undefined}
                        onChange={(event) => update(index, 'taxRate', event.target.value)}
                        className={cn('h-9 py-1.5 text-caption tabular', rowErrors.taxRate && 'border-danger')}
                      />
                      <CellError message={rowErrors.taxRate} />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        value={item.additionalCharges}
                        disabled={locked}
                        inputMode="decimal"
                        aria-label={`Item ${index + 1} additional charges`}
                        onChange={(event) => update(index, 'additionalCharges', event.target.value)}
                        className="h-9 py-1.5 text-caption tabular"
                      />
                    </td>
                    <td className="px-2 py-2">
                      <Input
                        value={item.discount}
                        disabled={locked}
                        inputMode="decimal"
                        aria-label={`Item ${index + 1} discount`}
                        onChange={(event) => update(index, 'discount', event.target.value)}
                        className="h-9 py-1.5 text-caption tabular"
                      />
                    </td>
                    <td className="px-2 py-2 text-right">
                      <span className="block text-caption font-medium tabular text-fg">
                        {saved?.total ?? '—'}
                      </span>
                      <span className="block text-[10px] text-fg-subtle">{currency}</span>
                    </td>
                    <td className="px-2 py-2">
                      <button
                        type="button"
                        aria-label={`Remove line item ${index + 1}`}
                        disabled={locked || items.length === 1}
                        onClick={() =>
                          setItems((current) => current.filter((_, position) => position !== index))
                        }
                        className="rounded-md p-1.5 text-fg-subtle transition hover:bg-danger-soft hover:text-danger disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            size="sm"
            variant="secondary"
            icon={Plus}
            disabled={locked || items.length >= 200}
            onClick={() => setItems((current) => [...current, emptyItem()])}
          >
            Add line item
          </Button>
          <p className="text-[11px] text-fg-subtle">
            {items.length} line item{items.length === 1 ? '' : 's'}
            {invalidCount ? ` · ${invalidCount} need attention` : ''}
          </p>
        </div>
      </div>

      <aside className="min-w-0">
        <div className="sticky top-20 space-y-3 rounded-xl border border-line bg-surface p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-label font-semibold text-fg">
              <Calculator size={15} aria-hidden="true" /> Summary
            </p>
            <Field label="" htmlFor="bid-currency" className="w-24">
              <Select
                id="bid-currency"
                value={currency}
                disabled={locked}
                aria-label="Currency"
                onChange={(event) => setCurrency(event.target.value)}
                className="h-8 py-1 text-caption"
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <dl className="space-y-2 border-t border-line pt-3 text-caption">
            {[
              ['Subtotal', totals?.subtotal],
              ['Tax', totals?.taxTotal],
              ['Additional charges', totals?.additionalCharges],
              ['Discount', totals?.discount],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-2">
                <dt className="text-fg-muted">{label}</dt>
                <dd className="tabular text-fg">
                  {value ?? '—'} <span className="text-[10px] text-fg-subtle">{currency}</span>
                </dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
              <dt className="text-sm font-semibold text-fg">Grand total</dt>
              <dd className="tabular text-base font-semibold text-fg">
                {totals?.grandTotal ?? '—'}{' '}
                <span className="text-[10px] font-normal text-fg-subtle">{currency}</span>
              </dd>
            </div>
          </dl>

          {!totals && (
            <p className="rounded-lg bg-surface-muted px-3 py-2 text-[11px] leading-relaxed text-fg-muted">
              Totals appear after the first save. The server calculates them in decimal minor units with
              half-up rounding.
            </p>
          )}

          <div className="space-y-2 border-t border-line pt-3">
            <Button
              size="sm"
              variant="secondary"
              icon={Save}
              loading={saving && !confirming}
              disabled={locked || Boolean(saving) || !dirty}
              fullWidth
              onClick={() => save('draft')}
            >
              Save draft
            </Button>
            <Button
              size="sm"
              icon={CheckCircle2}
              loading={saving && confirming}
              disabled={locked || Boolean(saving)}
              fullWidth
              onClick={() => save('confirmed')}
            >
              Confirm pricing
            </Button>
          </div>

          <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-fg-subtle">
            <Info size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
            Confirming records that you reviewed the figures. Nothing is submitted to the buyer.
          </p>
        </div>
      </aside>
    </div>
  );
}
