import { useMemo } from 'react';
import { CheckCircle2, Circle, CircleDot } from 'lucide-react';
import { ProgressBar } from '../ui/States.jsx';
import BidContextRail from './BidContextRail.jsx';
import BidSectionEditor from './BidSectionEditor.jsx';
import { cn } from '../../utils/cn.js';

function StatusIcon({ section }) {
  if (section.reviewStatus === 'approved') {
    return <CheckCircle2 size={13} className="text-success" aria-label="Approved" />;
  }
  if (section.verificationStatus === 'missing_information' || section.reviewStatus === 'rejected') {
    return <CircleDot size={13} className="text-danger" aria-label="Needs attention" />;
  }
  if (section.verificationStatus === 'partially_verified') {
    return <CircleDot size={13} className="text-warning" aria-label="Partly verified" />;
  }
  return <Circle size={13} className="text-fg-subtle/60" aria-label="Not started" />;
}

export default function BidWorkspace({
  sections = [],
  mapping = [],
  summary = {},
  activeKey,
  onSelect,
  locked,
  canManage,
  onChanged,
  onExportSection,
  exporting,
}) {
  const activeSection = useMemo(
    () => sections.find((section) => section.key === activeKey) || sections[0],
    [sections, activeKey]
  );

  const approved = sections.filter((section) => section.reviewStatus === 'approved').length;

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="grid grid-cols-1 xl:grid-cols-[264px_minmax(0,1fr)_320px]">
        {/* Section navigator */}
        <nav aria-label="Bid sections" className="border-b border-line xl:border-b-0 xl:border-r">
          <div className="border-b border-line px-3 py-3">
            <div className="flex items-center justify-between">
              <p className="text-caption font-semibold text-fg">Sections</p>
              <span className="text-[11px] tabular text-fg-subtle">
                {approved}/{sections.length} approved
              </span>
            </div>
            <ProgressBar
              value={approved}
              max={Math.max(sections.length, 1)}
              tone={approved === sections.length && sections.length ? 'success' : 'primary'}
              className="mt-2"
            />
            <p className="mt-2 text-[10px] text-fg-subtle">
              {summary.overallCompleteness ?? 0}% overall completeness
            </p>
          </div>

          <ul className="max-h-[220px] overflow-y-auto p-1.5 xl:max-h-[calc(100vh-22rem)]">
            {sections.map((section) => {
              const active = activeSection?.key === section.key;
              const requirementCount = mapping.filter((row) => row.sectionKey === section.key).length;
              return (
                <li key={section.key}>
                  <button
                    type="button"
                    onClick={() => onSelect(section.key)}
                    aria-current={active ? 'true' : undefined}
                    className={cn(
                      'flex w-full items-start gap-2 rounded-lg px-2 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                      active ? 'bg-primary-soft' : 'hover:bg-bg-subtle'
                    )}
                  >
                    <span className="mt-0.5 shrink-0">
                      <StatusIcon section={section} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'block truncate text-[12px] leading-snug',
                          active ? 'font-semibold text-primary' : 'font-medium text-fg'
                        )}
                      >
                        {section.order}. {section.title}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-fg-subtle">
                        <span className="tabular">{section.completeness}%</span>
                        {requirementCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular">{requirementCount} req</span>
                          </>
                        )}
                        {section.manuallyEdited && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>edited</span>
                          </>
                        )}
                        {section.placeholders?.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-warning">{section.placeholders.length} ph</span>
                          </>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Editor */}
        <div className="min-w-0 border-b border-line xl:border-b-0 xl:border-r">
          {activeSection ? (
            <BidSectionEditor
              key={activeSection.id}
              section={activeSection}
              locked={locked || !canManage}
              onChanged={onChanged}
              onExportSection={onExportSection}
              exporting={exporting}
            />
          ) : (
            <p className="p-6 text-caption text-fg-muted">No sections in this bid yet.</p>
          )}
        </div>

        {/* Context rail */}
        <aside aria-label="Section evidence and review" className="min-w-0">
          {activeSection ? (
            <BidContextRail
              key={activeSection.id}
              section={activeSection}
              mapping={mapping}
              locked={locked}
              canManage={canManage}
              onChanged={onChanged}
            />
          ) : null}
        </aside>
      </div>
    </div>
  );
}
