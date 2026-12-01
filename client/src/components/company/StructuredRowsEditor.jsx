import { useMemo } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { Input } from '../ui/Field.jsx';
import { cn } from '../../utils/cn.js';

function parseRows(value, fields) {
  return String(value || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split('|').map((part) => part.trim());
      const row = {};
      fields.forEach((field, index) => {
        row[field.key] = parts[index] ?? '';
      });
      return row;
    });
}

function serializeRows(rows, fields) {
  return rows
    .map((row) => fields.map((field) => row[field.key] ?? '').join(' | '))
    .join('\n');
}

/**
 * Edits one of the pipe-delimited list fields as structured rows while keeping
 * the stored value in the existing format the API expects.
 */
export default function StructuredRowsEditor({
  id,
  title,
  description,
  fields,
  value,
  onChange,
  addLabel = 'Add row',
  emptyLabel = 'Nothing recorded yet.',
  className = '',
}) {
  const rows = useMemo(() => parseRows(value, fields), [value, fields]);

  const updateCell = (index, key, nextValue) => {
    const next = rows.map((row, position) =>
      position === index ? { ...row, [key]: nextValue } : row
    );
    onChange(serializeRows(next, fields));
  };

  const addRow = () => {
    const empty = Object.fromEntries(fields.map((field) => [field.key, '']));
    onChange(serializeRows([...rows, empty], fields));
  };

  const removeRow = (index) => {
    onChange(serializeRows(rows.filter((_, position) => position !== index), fields));
  };

  return (
    <div className={cn('rounded-xl border border-line bg-surface', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <h3 className="text-label font-semibold text-fg" id={`${id}-title`}>
            {title}
          </h3>
          {description && <p className="mt-0.5 text-caption text-fg-subtle">{description}</p>}
        </div>
        <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={addRow}>
          {addLabel}
        </Button>
      </div>

      {rows.length ? (
        <ul className="divide-y divide-line" aria-labelledby={`${id}-title`}>
          {rows.map((row, index) => (
            <li key={index} className="px-4 py-3">
              <div
                className="grid gap-2"
                style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr)) 28px' }}
              >
                {fields.map((field, fieldIndex) => (
                  <label key={field.key} className="min-w-0">
                    <span className="mb-1 block text-[11px] font-medium text-fg-subtle">
                      {field.label}
                    </span>
                    <Input
                      value={row[field.key] ?? ''}
                      onChange={(event) => updateCell(index, field.key, event.target.value)}
                      placeholder={field.placeholder || field.label}
                      type={field.type || 'text'}
                      aria-label={`${title} row ${index + 1} ${field.label}`}
                      className={cn('h-9 py-1.5 text-caption')}
                      autoFocus={false}
                      data-field-index={fieldIndex}
                    />
                  </label>
                ))}
                <button
                  type="button"
                  onClick={() => removeRow(index)}
                  aria-label={`Remove ${title} row ${index + 1}`}
                  className="mt-5 self-start rounded-md p-1.5 text-fg-subtle transition hover:bg-danger-soft hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-5 text-caption text-fg-subtle">{emptyLabel}</p>
      )}
    </div>
  );
}
