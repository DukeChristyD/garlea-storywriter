import React, { useCallback, useRef, useState } from 'react';
import { X, UserPlus, Trash2, Users, Sparkles, AlertCircle, StickyNote, Pencil, Check } from 'lucide-react';
import { CharacterProfile, StoryAccentColor } from '../types/story';
import { DrawerShell } from './DrawerShell';
import { useModalAccessibility } from '../hooks/useModalAccessibility';

interface CharactersDrawerProps {
  onClose: () => void;
  characters: CharacterProfile[];
  currentUserName: string;
  notes: string;
  onUpdateNotes: (notes: string) => void;
  onAddCharacter: (char: CharacterProfile) => void;
  onUpdateCharacter: (char: CharacterProfile) => void;
  onDeleteCharacter: (id: string) => void;
}

const BADGE_COLORS: Record<StoryAccentColor, string> = {
  default: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300',
  orange: 'bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  teal: 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300',
  cyan: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-300',
  sky: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300',
  indigo: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-500/20 dark:text-indigo-300',
  violet: 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300',
  fuchsia: 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-500/20 dark:text-fuchsia-300',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
  pink: 'bg-pink-100 text-pink-800 dark:bg-pink-500/20 dark:text-pink-300',
};

const COLOR_OPTIONS: { color: StoryAccentColor; bgClass: string; label: string }[] = [
  { color: 'default', bgClass: 'bg-gray-400', label: 'Default Gray' },
  { color: 'amber', bgClass: 'bg-amber-400', label: 'Amber' },
  { color: 'orange', bgClass: 'bg-orange-400', label: 'Orange' },
  { color: 'emerald', bgClass: 'bg-emerald-400', label: 'Emerald' },
  { color: 'teal', bgClass: 'bg-teal-400', label: 'Teal' },
  { color: 'cyan', bgClass: 'bg-cyan-400', label: 'Cyan' },
  { color: 'sky', bgClass: 'bg-sky-400', label: 'Sky' },
  { color: 'indigo', bgClass: 'bg-indigo-400', label: 'Indigo' },
  { color: 'violet', bgClass: 'bg-violet-400', label: 'Violet' },
  { color: 'fuchsia', bgClass: 'bg-fuchsia-400', label: 'Fuchsia' },
  { color: 'rose', bgClass: 'bg-rose-400', label: 'Rose' },
  { color: 'pink', bgClass: 'bg-pink-400', label: 'Pink' },
];

interface CharacterFormModalProps {
  initial: CharacterProfile | null;
  characters: CharacterProfile[];
  currentUserName: string;
  onClose: () => void;
  onSubmit: (char: CharacterProfile) => void;
}

const CharacterFormModal: React.FC<CharacterFormModalProps> = ({ initial, characters, currentUserName, onClose, onSubmit }) => {
  const [name, setName] = useState(initial?.name || '');
  const [role, setRole] = useState(initial?.role || '');
  const [persona, setPersona] = useState(initial?.persona || '');
  const [bio, setBio] = useState(initial?.bio || '');
  const [accentColor, setAccentColor] = useState<StoryAccentColor>(initial?.accentColor || 'amber');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  // Stable close callback: the hook re-runs (and re-focuses) whenever it changes identity.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const stableClose = useCallback(() => closeRef.current(), []);
  useModalAccessibility(true, stableClose, dialogRef);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Character name is required.');
      return;
    }
    const isDuplicate = characters.some(
      (c) => c.id !== initial?.id && c.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (isDuplicate) {
      setErrorMessage(`A character named "${trimmedName}" already exists in this story (names are case-insensitive).`);
      return;
    }
    const now = Date.now();
    onSubmit({
      id: initial?.id || `char_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      role: role.trim() || 'Supporting Character',
      persona: persona.trim() || undefined,
      traits: initial?.traits || [],
      bio: bio.trim(),
      accentColor,
      createdBy: initial?.createdBy || currentUserName,
      createdAt: initial?.createdAt || initial?.updatedAt || now,
      updatedAt: now,
    });
  };

  const inputClass =
    'w-full px-3.5 py-2 text-sm rounded-xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in" onMouseDown={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="character-form-title"
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 shadow-2xl p-6 relative animate-scale-in"
      >
        <div className="flex items-center justify-between pb-4 border-b border-gray-200/70 dark:border-gray-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
              {initial ? <Pencil className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div>
              <h3 id="character-form-title" className="font-bold text-base">{initial ? `Edit ${initial.name}` : 'Add New Character'}</h3>
              <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">Unique names enable @ autocomplete in the editor</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMessage && (
          <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-rose-600 dark:text-rose-400 text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Character Name <span className="text-rose-500">*</span></label>
            <input type="text" autoFocus required placeholder="e.g., Duke Vance" value={name} onChange={(e) => { setName(e.target.value); setErrorMessage(null); }} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Role / Archetype</label>
            <input type="text" placeholder="e.g., Protagonist, Rebel Cartographer" value={role} onChange={(e) => setRole(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Persona / Voice</label>
            <input type="text" placeholder="e.g., Cynical but fiercely loyal; speaks in dry wit" value={persona} onChange={(e) => setPersona(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Description / Backstory</label>
            <textarea rows={3} placeholder="Backstory, physical traits, motivations, and scene goals..." value={bio} onChange={(e) => setBio(e.target.value)} className={`${inputClass} resize-none`} />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Badge Color</label>
            <div className="flex items-center gap-2 flex-wrap">
              {COLOR_OPTIONS.map((item) => (
                <button
                  key={item.color}
                  type="button"
                  onClick={() => setAccentColor(item.color)}
                  className={`w-6 h-6 rounded-full border transition-transform ${item.bgClass} ${accentColor === item.color ? 'ring-2 ring-offset-2 ring-amber-500 scale-125' : 'opacity-70 hover:opacity-100'}`}
                  title={item.label}
                  aria-label={item.label}
                  aria-pressed={accentColor === item.color}
                />
              ))}
            </div>
          </div>
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-gray-200/70 dark:border-gray-800">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] transition-colors">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 text-xs font-semibold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-colors flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{initial ? 'Save Changes' : 'Create Character'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const CharactersDrawer: React.FC<CharactersDrawerProps> = ({
  onClose,
  characters,
  currentUserName,
  notes,
  onUpdateNotes,
  onAddCharacter,
  onUpdateCharacter,
  onDeleteCharacter,
}) => {
  const [formTarget, setFormTarget] = useState<CharacterProfile | 'new' | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'cast' | 'notes'>('cast');

  const tabClass = (active: boolean) =>
    `flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
      active ? 'bg-amber-500 text-white shadow-sm' : 'text-[var(--text-secondary)] hover:bg-black/5 dark:hover:bg-white/10'
    }`;

  return (
    <>
      <DrawerShell
        icon={Users}
        tone="amber"
        title="Story Bible"
        subtitle={`${characters.length} cast ${characters.length === 1 ? 'member' : 'members'} · shared with collaborators`}
        onClose={onClose}
      >
        <div className="px-3.5 pt-2.5 pb-2 border-b border-[var(--border-subtle)] flex items-center gap-1.5 bg-black/[0.02] dark:bg-white/[0.02]" role="tablist">
          <button type="button" role="tab" aria-selected={activeTab === 'cast'} onClick={() => setActiveTab('cast')} className={tabClass(activeTab === 'cast')}>
            <Users className="w-3.5 h-3.5" />
            <span>Cast (@)</span>
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'notes'} onClick={() => setActiveTab('notes')} className={tabClass(activeTab === 'notes')}>
            <StickyNote className="w-3.5 h-3.5" />
            <span>Lore &amp; Notes</span>
          </button>
        </div>

        {activeTab === 'notes' ? (
          <div className="flex-1 p-4 flex flex-col gap-2 min-h-0">
            <p className="text-[11px] text-[var(--text-secondary)]">World-building notes, locations and Ink flag reminders. Shared with everyone on this story.</p>
            <textarea
              value={notes}
              onChange={(e) => onUpdateNotes(e.target.value)}
              placeholder="Write lore notes, location details, faction rules, or Ink variable reminders..."
              className="flex-1 w-full p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-gray-200/80 dark:border-gray-700/80 text-xs leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>
        ) : (
          <>
            <div className="p-3.5 border-b border-[var(--border-subtle)] bg-black/[0.02] dark:bg-white/[0.02]">
              <button
                type="button"
                onClick={() => setFormTarget('new')}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Character</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {characters.length === 0 ? (
                <div className="text-center py-12 px-4">
                  <Users className="w-8 h-8 text-amber-500/40 mx-auto mb-2" />
                  <p className="text-xs text-[var(--text-secondary)]">No characters yet. Add one to build your cast, then type @ in the editor to mention them.</p>
                </div>
              ) : (
                characters.map((ch) => (
                  <div key={ch.id} className="p-3.5 rounded-2xl bg-white dark:bg-[#28292d] border border-gray-200/80 dark:border-gray-700/80 shadow-sm hover:shadow-keep transition-all group">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full mb-1 ${BADGE_COLORS[ch.accentColor || 'default']}`}>{ch.role}</span>
                        <h4 className="font-bold text-sm break-words">{ch.name}</h4>
                      </div>
                      <div className="flex items-center gap-0.5 flex-shrink-0">
                        {confirmDeleteId === ch.id ? (
                          <>
                            <button type="button" onClick={() => { onDeleteCharacter(ch.id); setConfirmDeleteId(null); }} className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[10px] font-semibold flex items-center gap-1" aria-label={`Confirm delete ${ch.name}`}>
                              <Check className="w-3 h-3" /> Delete
                            </button>
                            <button type="button" onClick={() => setConfirmDeleteId(null)} className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10" aria-label="Cancel delete">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button type="button" onClick={() => setFormTarget(ch)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-secondary)] transition-opacity" title="Edit character" aria-label={`Edit ${ch.name}`}>
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => setConfirmDeleteId(ch.id)} className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 transition-opacity" title="Remove character" aria-label={`Remove ${ch.name}`}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {ch.persona && (
                      <div className="mt-2 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2 py-1 rounded-lg break-words [overflow-wrap:anywhere]">
                        <span className="font-semibold">Persona: </span>
                        {ch.persona}
                      </div>
                    )}
                    {ch.bio && (
                      <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed break-words [overflow-wrap:anywhere] whitespace-pre-wrap">{ch.bio}</p>
                    )}
                    <p className="mt-2 text-[10px] text-[var(--text-secondary)] opacity-70">Added by {ch.createdBy}</p>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </DrawerShell>

      {formTarget && (
        <CharacterFormModal
          initial={formTarget === 'new' ? null : formTarget}
          characters={characters}
          currentUserName={currentUserName}
          onClose={() => setFormTarget(null)}
          onSubmit={(char) => {
            if (formTarget === 'new') onAddCharacter(char);
            else onUpdateCharacter(char);
            setFormTarget(null);
          }}
        />
      )}
    </>
  );
};
