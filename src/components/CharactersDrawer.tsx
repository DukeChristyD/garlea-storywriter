import React, { useState, useEffect } from 'react';
import { X, UserPlus, Trash2, Users, Sparkles, PanelRightClose, AlertCircle, StickyNote } from 'lucide-react';
import { CharacterProfile, StoryAccentColor } from '../types/story';

interface CharactersDrawerProps {
  isOpen: boolean;
  isAnyDrawerOpen?: boolean;
  onClose: () => void;
  onOpen: () => void;
  characters: CharacterProfile[];
  currentUserName: string;
  onAddCharacter: (char: CharacterProfile) => void;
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

export const CharactersDrawer: React.FC<CharactersDrawerProps> = ({
  isOpen,
  isAnyDrawerOpen = false,
  onClose,
  onOpen,
  characters,
  currentUserName,
  onAddCharacter,
  onDeleteCharacter,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [persona, setPersona] = useState('');
  const [bio, setBio] = useState('');
  const [accentColor, setAccentColor] = useState<StoryAccentColor>('amber');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'cast' | 'scratchpad'>('cast');
  const [scratchpad, setScratchpad] = useState<string>(() => {
    try {
      return localStorage.getItem('garlea_story_bible_scratchpad_v1') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('garlea_story_bible_scratchpad_v1', scratchpad);
    } catch {
      // Ignore storage errors
    }
  }, [scratchpad]);

  // When collapsed: render sleek slim edge toggle on the right (hidden if any side panel is open)
  if (!isOpen) {
    if (isAnyDrawerOpen) return null;
    return (
      <div className="absolute right-0 top-[38%] -translate-y-1/2 z-30">
        <button
          onClick={onOpen}
          className="flex items-center gap-1.5 py-3 px-1.5 rounded-l-2xl bg-[var(--bg-surface)] border-l border-t border-b border-[var(--border-subtle)] shadow-keep text-xs font-semibold text-[var(--text-secondary)] hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-all select-none cursor-pointer"
          title="Expand Characters Panel"
        >
          <Users className="w-4 h-4 text-amber-500" />
          <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-bold tracking-wide">
            Characters ({characters.length})
          </span>
        </button>
      </div>
    );
  }

  const handleOpenModal = () => {
    setName('');
    setRole('');
    setPersona('');
    setBio('');
    setAccentColor('amber');
    setErrorMessage(null);
    setModalOpen(true);
  };

  const handleNameChange = (val: string) => {
    setName(val);
    if (errorMessage) {
      setErrorMessage(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage('Character name is required.');
      return;
    }

    // Case-insensitive uniqueness check: DUKE is same as duke
    const isDuplicate = characters.some(
      (c) => c.name.trim().toLowerCase() === trimmedName.toLowerCase()
    );

    if (isDuplicate) {
      setErrorMessage(
        `A character named "${trimmedName}" already exists in this story (names are case-insensitive).`
      );
      return;
    }

    const newChar: CharacterProfile = {
      id: `char_${Date.now()}`,
      name: trimmedName,
      role: role.trim() || 'Supporting Character',
      persona: persona.trim() || undefined,
      traits: [],
      bio: bio.trim(),
      accentColor,
      createdBy: currentUserName,
      updatedAt: Date.now(),
    };

    onAddCharacter(newChar);
    setModalOpen(false);
  };

  return (
    <>
      <div className="w-80 sm:w-96 h-full border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col shadow-xl animate-slide-in-right z-20">
        {/* Header */}
        <div className="px-5 py-4 border-b border-gray-200/80 dark:border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm">Story Bible</h3>
              <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                {characters.length} cast {characters.length === 1 ? 'member' : 'members'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] transition-colors"
            title="Collapse Panel"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
        </div>

        {/* Story Bible Tabs: Cast (@) | Scratchpad */}
        <div className="px-3.5 pt-2.5 pb-2 border-b border-gray-200/80 dark:border-gray-800 flex items-center gap-1.5 bg-[#f8f9fa] dark:bg-[#17181b]">
          <button
            type="button"
            onClick={() => setActiveTab('cast')}
            className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
              activeTab === 'cast'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Cast (@)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('scratchpad')}
            className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
              activeTab === 'scratchpad'
                ? 'bg-amber-500 text-white shadow-sm'
                : 'text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <StickyNote className="w-3.5 h-3.5" />
            <span>Lore &amp; Notes</span>
          </button>
        </div>

        {activeTab === 'scratchpad' ? (
          <div className="flex-1 p-4 flex flex-col gap-2">
            <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
              Persistent world-building notes, locations, and Ink flag reminders:
            </p>
            <textarea
              value={scratchpad}
              onChange={(e) => setScratchpad(e.target.value)}
              placeholder="Write lore notes, location details, faction rules, or Ink variable reminders..."
              className="flex-1 w-full p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-gray-200/80 dark:border-gray-700/80 text-xs leading-relaxed resize-none focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>
        ) : (
          <>
        {/* Action Button: + Add Character (opens Pop-up Form) */}
        <div className="p-3.5 border-b border-gray-200/80 dark:border-gray-800 bg-[#f8f9fa] dark:bg-[#17181b]">
          <button
            type="button"
            onClick={handleOpenModal}
            className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Add Character</span>
          </button>
        </div>

        {/* Character Cards List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {characters.length === 0 ? (
            <div className="text-center py-12 px-4">
              <Users className="w-8 h-8 text-amber-500/40 mx-auto mb-2" />
              <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                No characters added yet. Click &ldquo;+ Add Character&rdquo; to build your cast.
              </p>
            </div>
          ) : (
            characters.map((ch) => (
              <div
                key={ch.id}
                className="p-3.5 rounded-2xl bg-white dark:bg-[#28292d] border border-gray-200/80 dark:border-gray-700/80 shadow-sm hover:shadow-keep transition-all group"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full mb-1 ${
                        BADGE_COLORS[ch.accentColor || 'default']
                      }`}
                    >
                      {ch.role}
                    </span>
                    <h4 className="font-bold text-sm">{ch.name}</h4>
                  </div>
                  <button
                    onClick={() => onDeleteCharacter(ch.id)}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 transition-opacity"
                    title="Remove Character"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {ch.persona && (
                  <div className="mt-2 text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 px-2 py-1 rounded-lg break-words [overflow-wrap:anywhere]">
                    <span className="font-semibold">Persona: </span>
                    {ch.persona}
                  </div>
                )}

                {ch.bio && (
                  <p className="mt-1.5 text-xs text-[#5f6368] dark:text-[#9aa0a6] leading-relaxed break-words [overflow-wrap:anywhere]">
                    {ch.bio}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
          </>
        )}
      </div>

      {/* Pop-up Modal to Add Character */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 shadow-2xl p-6 relative animate-scale-in">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-200/70 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base">Add New Character</h3>
                  <p className="text-xs text-[#5f6368] dark:text-[#9aa0a6]">
                    Unique names enable @ character autocomplete in the editor
                  </p>
                </div>
              </div>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-rose-600 dark:text-rose-400 text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Form Fields: Name, Role, Persona, Description */}
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#202124] dark:text-[#e8eaed]">
                  Character Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  placeholder="e.g., Duke Vance"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-[#202124] dark:text-[#e8eaed]">
                  Role / Archetype
                </label>
                <input
                  type="text"
                  placeholder="e.g., Protagonist, Rebel Cartographer"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-[#202124] dark:text-[#e8eaed]">
                  Persona / Voice
                </label>
                <input
                  type="text"
                  placeholder="e.g., Cynical but fiercely loyal; speaks in dry wit"
                  value={persona}
                  onChange={(e) => setPersona(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1 text-[#202124] dark:text-[#e8eaed]">
                  Description / Backstory
                </label>
                <textarea
                  rows={3}
                  placeholder="Backstory, physical traits, motivations, and scene goals..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              {/* Accent Color Picker */}
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-[#202124] dark:text-[#e8eaed]">
                  Badge Color
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {COLOR_OPTIONS.map((item) => (
                    <button
                      key={item.color}
                      type="button"
                      onClick={() => setAccentColor(item.color)}
                      className={`w-6 h-6 rounded-full border transition-transform ${item.bgClass} ${
                        accentColor === item.color
                          ? 'ring-2 ring-offset-2 ring-amber-500 scale-125'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                      title={item.label}
                    />
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-4 border-t border-gray-200/70 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Create Character</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
