import React, { useState } from 'react';
import { X, UserPlus, Trash2, Users, Sparkles, PanelRightClose } from 'lucide-react';
import { CharacterProfile, StoryAccentColor } from '../types/story';

interface CharactersDrawerProps {
  isOpen: boolean;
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
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300',
  sky: 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300',
  violet: 'bg-violet-100 text-violet-800 dark:bg-violet-500/20 dark:text-violet-300',
  rose: 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300',
};

export const CharactersDrawer: React.FC<CharactersDrawerProps> = ({
  isOpen,
  onClose,
  onOpen,
  characters,
  currentUserName,
  onAddCharacter,
  onDeleteCharacter,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [traitsInput, setTraitsInput] = useState('');
  const [bio, setBio] = useState('');
  const [accentColor, setAccentColor] = useState<StoryAccentColor>('amber');

  // When collapsed: render sleek slim edge toggle on the right (above Suggestions)
  if (!isOpen) {
    return (
      <div className="absolute right-0 top-[38%] -translate-y-1/2 z-30">
        <button
          onClick={onOpen}
          className="flex items-center gap-1.5 py-3 px-1.5 rounded-l-2xl bg-white dark:bg-[#202124] border-l border-t border-b border-gray-200 dark:border-gray-700 shadow-keep text-xs font-semibold text-[#5f6368] dark:text-[#9aa0a6] hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-all select-none cursor-pointer"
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const newChar: CharacterProfile = {
      id: `char_${Date.now()}`,
      name: name.trim(),
      role: role.trim() || 'Supporting Character',
      traits: traitsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      bio: bio.trim(),
      accentColor,
      createdBy: currentUserName,
      updatedAt: Date.now(),
    };

    onAddCharacter(newChar);
    setName('');
    setRole('');
    setTraitsInput('');
    setBio('');
  };

  return (
    <div className="w-80 sm:w-96 h-full border-l border-gray-200 dark:border-gray-800 bg-white dark:bg-[#202124] flex flex-col shadow-xl animate-slide-in-right z-20">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-200/80 dark:border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm">Story Characters</h3>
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

      {/* Add Character Card (Google Keep style) */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-b border-gray-200/80 dark:border-gray-800 bg-[#f8f9fa] dark:bg-[#17181b] space-y-2.5"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-[#5f6368] dark:text-[#9aa0a6] flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-500" /> Add Character Card
          </span>
          <div className="flex items-center gap-1">
            {(['amber', 'emerald', 'sky', 'violet', 'rose'] as StoryAccentColor[]).map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setAccentColor(col)}
                className={`w-4 h-4 rounded-full border ${
                  accentColor === col ? 'ring-2 ring-offset-1 ring-gray-400 scale-110' : 'opacity-70'
                } ${
                  col === 'amber'
                    ? 'bg-amber-400'
                    : col === 'emerald'
                    ? 'bg-emerald-400'
                    : col === 'sky'
                    ? 'bg-sky-400'
                    : col === 'violet'
                    ? 'bg-violet-400'
                    : 'bg-rose-400'
                }`}
              />
            ))}
          </div>
        </div>

        <input
          type="text"
          placeholder="Character Name (e.g., Lyra Vance)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500"
        />
        <input
          type="text"
          placeholder="Role / Archetype (e.g., Rebel Cartographer)"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500"
        />
        <input
          type="text"
          placeholder="Traits (comma separated: Brave, Witty, Stoic)"
          value={traitsInput}
          onChange={(e) => setTraitsInput(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500"
        />
        <textarea
          rows={2}
          placeholder="Backstory, motivations, or voice notes..."
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500 resize-none"
        />

        <button
          type="submit"
          className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Save to Cast</span>
        </button>
      </form>

      {/* Character Cards List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {characters.length === 0 ? (
          <p className="text-center text-xs text-[#5f6368] dark:text-[#9aa0a6] py-8">
            No characters added yet. Create your first character card above.
          </p>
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

              {ch.bio && (
                <p className="mt-1.5 text-xs text-[#5f6368] dark:text-[#9aa0a6] leading-relaxed">
                  {ch.bio}
                </p>
              )}

              {ch.traits.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {ch.traits.map((t, i) => (
                    <span
                      key={i}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.07] font-medium"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
