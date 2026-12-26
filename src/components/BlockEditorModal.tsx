import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { CATEGORY_META } from '../data/options';
import type { BlockCategory, RoutineBlock } from '../types';

interface BlockEditorModalProps {
  block: RoutineBlock | null; // null = creating new block
  defaultLeadMinutes: number;
  onSave: (block: RoutineBlock) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

const CATEGORIES = Object.keys(CATEGORY_META) as BlockCategory[];

export function BlockEditorModal({
  block,
  defaultLeadMinutes,
  onSave,
  onDelete,
  onClose,
}: BlockEditorModalProps) {
  const [title, setTitle] = useState(block?.title ?? '');
  const [category, setCategory] = useState<BlockCategory>(block?.category ?? 'physical');
  const [startTime, setStartTime] = useState(block?.startTime ?? '08:00');
  const [durationMinutes, setDurationMinutes] = useState(block?.durationMinutes ?? 30);
  const [description, setDescription] = useState(block?.description ?? '');
  const [why, setWhy] = useState(block?.why ?? '');
  const [alarmEnabled, setAlarmEnabled] = useState(block?.alarmEnabled ?? true);
  const [alarmLeadMinutes, setAlarmLeadMinutes] = useState(block?.alarmLeadMinutes ?? defaultLeadMinutes);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      id: block?.id ?? `custom-${Date.now()}`,
      title: title.trim(),
      category,
      startTime,
      durationMinutes: Math.max(5, Math.min(240, durationMinutes || 30)),
      description: description.trim() || 'Stay present and follow through on this block.',
      why: why.trim() || 'Custom anchor you added to personalize your day.',
      alarmEnabled,
      alarmLeadMinutes,
      completed: block?.completed ?? false,
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">{block ? 'Edit Routine Block' : 'Add Routine Block'}</h2>
            <p className="modal-subtitle">Customize timing, notes, and alarm alert preference.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="blk-title">Block title</label>
            <input
              id="blk-title"
              className="input"
              type="text"
              placeholder="e.g. Evening mobility stretch"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field-grid-3">
            <div className="field">
              <label htmlFor="blk-category">Pillar</label>
              <select
                id="blk-category"
                className="select"
                value={category}
                onChange={(e) => setCategory(e.target.value as BlockCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_META[c].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="blk-start">Start time</label>
              <input
                id="blk-start"
                className="input tabular"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="blk-dur">Minutes</label>
              <input
                id="blk-dur"
                className="input tabular"
                type="number"
                min={5}
                max={240}
                step={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="blk-desc">Action notes</label>
            <textarea
              id="blk-desc"
              className="textarea"
              placeholder="What exactly will you do during this block?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="blk-why">Why it matters (optional)</label>
            <input
              id="blk-why"
              className="input"
              type="text"
              placeholder="Helps keep motivation clear when the alarm rings"
              value={why}
              onChange={(e) => setWhy(e.target.value)}
            />
          </div>

          <div className="permission-preview-box" style={{ padding: '12px 14px', marginBottom: 0 }}>
            <div className="switch-row" style={{ padding: '4px 0' }}>
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 700 }}>Arm alarm for this block</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                  Play alert &amp; send phone notification automatically
                </div>
              </div>
              <button
                type="button"
                className={`toggle ${alarmEnabled ? 'on' : ''}`}
                onClick={() => setAlarmEnabled(!alarmEnabled)}
                aria-label="Toggle block alarm"
              >
                <span className="toggle-thumb" />
              </button>
            </div>

            {alarmEnabled && (
              <div className="switch-row" style={{ padding: '10px 0 2px' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>Ring timing</span>
                <select
                  className="select"
                  style={{ width: 170, height: 36, fontSize: '0.82rem' }}
                  value={alarmLeadMinutes}
                  onChange={(e) => setAlarmLeadMinutes(Number(e.target.value))}
                >
                  <option value={0}>Right at start time</option>
                  <option value={5}>5 min before</option>
                  <option value={10}>10 min before</option>
                  <option value={15}>15 min before</option>
                </select>
              </div>
            )}
          </div>

          <div className="modal-footer">
            <div>
              {block && onDelete && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => onDelete(block.id)}
                >
                  <Trash2 size={14} /> Delete
                </button>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-soft" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                {block ? 'Save Changes' : 'Add Block'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
