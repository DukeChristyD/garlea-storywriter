import React, { useState, useRef, useEffect } from 'react';
import {
  Plus,
  X,
  Feather,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  LogOut,
  Trash2,
  Sparkles,
  MoreVertical,
  Edit2,
  Archive,
} from 'lucide-react';
import { Story, StoryAccentColor, UserProfile } from '../types/story';

interface ChromeTabSidebarProps {
  stories: Story[];
  openTabIds: string[];
  activeStoryId: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectTab: (storyId: string) => void;
  onCloseTab: (storyId: string, e: React.MouseEvent) => void;
  onCreateStory: (title?: string, color?: StoryAccentColor) => void;
  onDeleteStory: (storyId: string) => void;
  onUpdateStoryMetaAndColor?: (storyId: string, title: string, color: StoryAccentColor) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  user?: UserProfile | null;
  onSignOut?: () => void;
}

const ACCENT_DOT: Record<StoryAccentColor, string> = {
  default: 'bg-gray-400',
  amber: 'bg-amber-500',
  orange: 'bg-orange-500',
  emerald: 'bg-emerald-500',
  teal: 'bg-teal-500',
  cyan: 'bg-cyan-500',
  sky: 'bg-sky-500',
  indigo: 'bg-indigo-500',
  violet: 'bg-violet-500',
  fuchsia: 'bg-fuchsia-500',
  rose: 'bg-rose-500',
  pink: 'bg-pink-500',
};

const DOT_PALETTE: { color: StoryAccentColor; label: string; bgClass: string }[] = [
  { color: 'default', label: 'Default Gray', bgClass: 'bg-gray-400' },
  { color: 'amber', label: 'Amber', bgClass: 'bg-amber-500' },
  { color: 'orange', label: 'Orange', bgClass: 'bg-orange-500' },
  { color: 'emerald', label: 'Emerald', bgClass: 'bg-emerald-500' },
  { color: 'teal', label: 'Teal', bgClass: 'bg-teal-500' },
  { color: 'cyan', label: 'Cyan', bgClass: 'bg-cyan-500' },
  { color: 'sky', label: 'Sky', bgClass: 'bg-sky-500' },
  { color: 'indigo', label: 'Indigo', bgClass: 'bg-indigo-500' },
  { color: 'violet', label: 'Violet', bgClass: 'bg-violet-500' },
  { color: 'fuchsia', label: 'Fuchsia', bgClass: 'bg-fuchsia-500' },
  { color: 'rose', label: 'Rose', bgClass: 'bg-rose-500' },
  { color: 'pink', label: 'Pink', bgClass: 'bg-pink-500' },
];

export const ChromeTabSidebar: React.FC<ChromeTabSidebarProps> = ({
  stories,
  openTabIds,
  activeStoryId,
  collapsed,
  onToggleCollapse,
  onSelectTab,
  onCloseTab,
  onCreateStory,
  onDeleteStory,
  onUpdateStoryMetaAndColor,
  searchQuery,
  onSearchChange,
  user,
  onSignOut,
}) => {
  // Modal states
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [selectedColor, setSelectedColor] = useState<StoryAccentColor>('amber');

  // Edit story modal
  const [editingStory, setEditingStory] = useState<{ id: string; title: string; color: StoryAccentColor } | null>(null);

  // 3-dots action menu dropdown
  const [activeMenuStoryId, setActiveMenuStoryId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActiveMenuStoryId(null);
      }
    };
    if (activeMenuStoryId) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [activeMenuStoryId]);

  const openStories = openTabIds
    .map((id) => stories.find((s) => s.id === id))
    .filter((s): s is Story => Boolean(s));

  const closedStories = stories.filter((s) => !openTabIds.includes(s.id));

  const filteredOpen = openStories.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredClosed = closedStories.filter((s) =>
    s.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleOpenCreateModal = () => {
    setNewTitle('');
    setSelectedColor('amber');
    setCreateModalOpen(true);
  };

  const handleConfirmCreate = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateStory(newTitle.trim() || 'Untitled Story', selectedColor);
    setCreateModalOpen(false);
  };

  const handleConfirmEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStory) return;
    onUpdateStoryMetaAndColor?.(editingStory.id, editingStory.title.trim() || 'Untitled Story', editingStory.color);
    setEditingStory(null);
  };

  return (
    <>
      <aside
        className={`${
          collapsed ? 'w-[68px]' : 'w-72'
        } h-full flex-shrink-0 bg-[var(--bg-sidebar)] border-r border-[var(--border-subtle)] flex flex-col transition-all duration-300 ease-out select-none`}
      >
        {/* Browser Top Chrome Header */}
        <div className="h-14 px-3.5 flex items-center justify-between border-b border-gray-200/70 dark:border-gray-800/80">
          {!collapsed && (
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                <Feather className="w-4 h-4" />
              </div>
              <span className="font-bold text-base tracking-tight truncate">Garlea</span>
            </div>
          )}
          <button
            onClick={onToggleCollapse}
            className={`p-2 rounded-lg text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10 transition-colors ${
              collapsed ? 'mx-auto' : 'ml-1 flex-shrink-0'
            }`}
            title={collapsed ? 'Expand Story Tabs' : 'Collapse Story Tabs'}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* New Story Tab Button (Google Keep Compose Pill) */}
        <div className="p-3">
          <button
            onClick={handleOpenCreateModal}
            className={`w-full flex items-center ${
              collapsed ? 'justify-center px-0' : 'justify-start px-4 gap-3'
            } py-2.5 rounded-2xl bg-white dark:bg-[#202124] hover:bg-amber-50 dark:hover:bg-[#292a2e] text-[#202124] dark:text-[#e8eaed] font-medium text-sm shadow-keep transition-all duration-200 border border-gray-200/60 dark:border-gray-700/70`}
            title="New Story Tab"
          >
            <Plus className="w-5 h-5 text-amber-500 flex-shrink-0" />
            {!collapsed && <span>New Story Tab</span>}
          </button>
        </div>

        {/* Search Bar */}
        {!collapsed && (
          <div className="px-3 pb-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Filter story tabs..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-transparent focus:border-amber-500/60 focus:bg-white dark:focus:bg-[#202124] focus:outline-none transition-all"
              />
            </div>
          </div>
        )}

        {/* Chrome-Style Vertical Tabs */}
        <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1">
          {!collapsed && (
            <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6]">
              Open Story Tabs ({filteredOpen.length})
            </div>
          )}

          {filteredOpen.map((story) => {
            const isActive = story.id === activeStoryId;
            const totalWords = story.chapters.reduce(
              (acc, ch) => acc + ch.content.trim().split(/\s+/).filter(Boolean).length,
              0
            );
            const isMenuOpen = activeMenuStoryId === story.id;

            return (
              <div
                key={story.id}
                onClick={() => onSelectTab(story.id)}
                className={`group relative flex items-center ${
                  collapsed ? 'justify-center px-2 py-3' : 'justify-between px-3 py-2.5'
                } rounded-xl cursor-pointer transition-all duration-200 ${
                  isActive
                    ? 'bg-amber-50/90 dark:bg-amber-500/15 text-[#202124] dark:text-white shadow-sm ring-1 ring-amber-300/50 dark:ring-amber-500/30 border border-amber-300 dark:border-amber-500/40'
                    : 'text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                }`}
                title={`${story.title || 'Untitled Story'} • ${story.chapters.length} chapters • ${totalWords} words • Updated ${new Date(story.updatedAt).toLocaleDateString()}`}
              >
                {/* Active Chrome Left Pill Indicator */}
                {isActive && (
                  <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-amber-500 transition-all" />
                )}

                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative w-4 h-4 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 -rotate-90" viewBox="0 0 20 20">
                      <circle
                        cx="10"
                        cy="10"
                        r="7"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        className="opacity-15"
                      />
                      <circle
                        cx="10"
                        cy="10"
                        r="7"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeDasharray={44}
                        strokeDashoffset={44 - 44 * Math.min(1, totalWords / 2000)}
                        strokeLinecap="round"
                        className="text-amber-500 transition-all duration-300"
                      />
                    </svg>
                    <span
                      className={`absolute w-1.5 h-1.5 rounded-full ${
                        ACCENT_DOT[story.accentColor || 'default']
                      }`}
                    />
                  </div>
                  {!collapsed && (
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{story.title || 'Untitled Story'}</p>
                      <p className="text-[10px] opacity-75 truncate">
                        {story.chapters.length} ch • {totalWords} words
                      </p>
                    </div>
                  )}
                </div>

                {!collapsed && (
                  <div className="flex items-center gap-0.5">
                    {/* 3-Dots Action Button */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuStoryId(isMenuOpen ? null : story.id);
                        }}
                        className={`p-1 rounded-md text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-black/10 dark:hover:bg-white/10 transition-colors ${
                          isMenuOpen ? 'opacity-100 bg-black/10 dark:bg-white/10' : 'opacity-0 group-hover:opacity-100'
                        }`}
                        title="Story Options"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>

                      {/* Dropdown Menu */}
                      {isMenuOpen && (
                        <div
                          ref={menuRef}
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-full mt-1 w-36 py-1.5 rounded-xl bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 shadow-keep-hover z-50 animate-scale-in"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuStoryId(null);
                              setEditingStory({
                                id: story.id,
                                title: story.title,
                                color: story.accentColor || 'default',
                              });
                            }}
                            className="w-full text-left px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-[#202124] dark:text-[#e8eaed]"
                          >
                            <Edit2 className="w-3.5 h-3.5 text-amber-500" />
                            <span>Edit Story</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              setActiveMenuStoryId(null);
                              onCloseTab(story.id, e);
                            }}
                            className="w-full text-left px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-[#5f6368] dark:text-[#9aa0a6]"
                          >
                            <Archive className="w-3.5 h-3.5 text-sky-500" />
                            <span>Archive Tab</span>
                          </button>
                          <div className="my-1 border-t border-gray-200/80 dark:border-gray-700/80" />
                          <button
                            type="button"
                            onClick={() => {
                              setActiveMenuStoryId(null);
                              onDeleteStory(story.id);
                            }}
                            className="w-full text-left px-3 py-1.5 text-xs font-semibold hover:bg-rose-500/10 text-rose-500 flex items-center gap-2"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>

                  </div>
                )}
              </div>
            );
          })}

          {/* Closed / Library Stories */}
          {!collapsed && filteredClosed.length > 0 && (
            <div className="pt-4">
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#5f6368] dark:text-[#9aa0a6]">
                Story Library ({filteredClosed.length})
              </div>
              <div className="space-y-1 mt-1">
                {filteredClosed.map((story) => {
                  const isMenuOpen = activeMenuStoryId === story.id;
                  return (
                    <div
                      key={story.id}
                      onClick={() => onSelectTab(story.id)}
                      className="group flex items-center justify-between px-3 py-2 rounded-xl text-xs text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] cursor-pointer transition-colors relative"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full flex-shrink-0 ${
                            ACCENT_DOT[story.accentColor || 'default']
                          }`}
                        />
                        <span className="truncate">{story.title}</span>
                      </div>

                      {/* 3-Dots for Library Story */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMenuStoryId(isMenuOpen ? null : story.id);
                          }}
                          className={`p-1 rounded-md text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-black/10 dark:hover:bg-white/10 transition-colors ${
                            isMenuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                          title="Options"
                        >
                          <MoreVertical className="w-3 h-3" />
                        </button>

                        {isMenuOpen && (
                          <div
                            ref={menuRef}
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-0 top-full mt-1 w-36 py-1.5 rounded-xl bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 shadow-keep-hover z-50 animate-scale-in"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuStoryId(null);
                                setEditingStory({
                                  id: story.id,
                                  title: story.title,
                                  color: story.accentColor || 'default',
                                });
                              }}
                              className="w-full text-left px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-[#202124] dark:text-[#e8eaed]"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-amber-500" />
                              <span>Edit Story</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuStoryId(null);
                                onSelectTab(story.id);
                              }}
                              className="w-full text-left px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2 text-[#5f6368] dark:text-[#9aa0a6]"
                            >
                              <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                              <span>Open Tab</span>
                            </button>
                            <div className="my-1 border-t border-gray-200/80 dark:border-gray-700/80" />
                            <button
                              type="button"
                              onClick={() => {
                                setActiveMenuStoryId(null);
                                onDeleteStory(story.id);
                              }}
                              className="w-full text-left px-3 py-1.5 text-xs font-semibold hover:bg-rose-500/10 text-rose-500 flex items-center gap-2"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom: User Profile & Logout */}
        {user && !collapsed && (
          <div className="p-3 border-t border-gray-200/70 dark:border-gray-800/80">
            <div className="flex items-center gap-2.5 px-2 py-2 rounded-xl bg-white/80 dark:bg-[#202124]/80 border border-gray-200/60 dark:border-gray-700/60">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  className="w-7 h-7 rounded-full flex-shrink-0"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[#5865F2] text-white text-xs font-bold flex items-center justify-center flex-shrink-0">
                  {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'W'}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate">{user.displayName || 'Writer'}</p>
                <p className="text-[10px] text-[#5f6368] dark:text-[#9aa0a6] truncate">{user.email}</p>
              </div>
              {onSignOut && (
                <button
                  onClick={onSignOut}
                  className="p-1.5 rounded-full hover:bg-rose-500/15 text-rose-500 transition-colors flex-shrink-0"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
        {user && collapsed && (
          <div className="p-2 border-t border-gray-200/70 dark:border-gray-800/80 flex flex-col items-center gap-1.5">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                className="w-7 h-7 rounded-full"
              />
            ) : (
              <div className="w-7 h-7 rounded-full bg-[#5865F2] text-white text-xs font-bold flex items-center justify-center">
                {user.displayName ? user.displayName.charAt(0).toUpperCase() : 'W'}
              </div>
            )}
            {onSignOut && (
              <button
                onClick={onSignOut}
                className="p-1 rounded-full hover:bg-rose-500/15 text-rose-500 transition-colors"
                title="Sign Out"
              >
                <LogOut className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </aside>

      {/* New Story Modal with Name & Dot Accent Color */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 shadow-2xl p-6 relative animate-scale-in">
            <div className="flex items-center justify-between pb-3.5 border-b border-gray-200/70 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
                  <Plus className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-base">New Story</h3>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCreate} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#202124] dark:text-[#e8eaed]">
                  Story Title
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g., The Obsidian Citadel"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-2 text-[#202124] dark:text-[#e8eaed]">
                  Sidebar Tab Color Dot
                </label>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {DOT_PALETTE.map((item) => (
                    <button
                      key={item.color}
                      type="button"
                      onClick={() => setSelectedColor(item.color)}
                      className={`w-6 h-6 rounded-full ${item.bgClass} transition-transform ${
                        selectedColor === item.color
                          ? 'ring-2 ring-offset-2 ring-amber-500 scale-125'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                      title={item.label}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200/70 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Create Story</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Story Modal (3-Dots Option: Edit Title & Color) */}
      {editingStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#202124] border border-gray-200 dark:border-gray-700 shadow-2xl p-6 relative animate-scale-in">
            <div className="flex items-center justify-between pb-3.5 border-b border-gray-200/70 dark:border-gray-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500">
                  <Edit2 className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-base">Edit Story</h3>
              </div>
              <button
                onClick={() => setEditingStory(null)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1 text-[#202124] dark:text-[#e8eaed]">
                  Story Title
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="Story Title..."
                  value={editingStory.title}
                  onChange={(e) => setEditingStory({ ...editingStory, title: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm rounded-xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200 dark:border-gray-700 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-2 text-[#202124] dark:text-[#e8eaed]">
                  Sidebar Tab Color Dot
                </label>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {DOT_PALETTE.map((item) => (
                    <button
                      key={item.color}
                      type="button"
                      onClick={() => setEditingStory({ ...editingStory, color: item.color })}
                      className={`w-6 h-6 rounded-full ${item.bgClass} transition-transform ${
                        editingStory.color === item.color
                          ? 'ring-2 ring-offset-2 ring-amber-500 scale-125'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                      title={item.label}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-200/70 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setEditingStory(null)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-amber-500 hover:bg-amber-600 text-white shadow-sm transition-colors flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
