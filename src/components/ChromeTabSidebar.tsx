import React from 'react';
import {
  Plus,
  X,
  Feather,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  LogOut,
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
  onCreateStory: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  user?: UserProfile | null;
  onSignOut?: () => void;
}

const ACCENT_DOT: Record<StoryAccentColor, string> = {
  default: 'bg-gray-400',
  amber: 'bg-amber-500',
  emerald: 'bg-emerald-500',
  sky: 'bg-sky-500',
  violet: 'bg-violet-500',
  rose: 'bg-rose-500',
};

export const ChromeTabSidebar: React.FC<ChromeTabSidebarProps> = ({
  stories,
  openTabIds,
  activeStoryId,
  collapsed,
  onToggleCollapse,
  onSelectTab,
  onCloseTab,
  onCreateStory,
  searchQuery,
  onSearchChange,
  user,
  onSignOut,
}) => {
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

  return (
    <aside
      className={`${
        collapsed ? 'w-[68px]' : 'w-72'
      } h-full flex-shrink-0 bg-[#eef1f5] dark:bg-[#131417] sepia:bg-[#e8dfc8] border-r border-gray-200/90 dark:border-gray-800 sepia:border-[#d6c7a4] flex flex-col transition-all duration-300 ease-out select-none`}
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
          className={`p-2 rounded-lg text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/5 dark:hover:bg-white/10 transition-colors ${collapsed ? 'mx-auto' : 'ml-1 flex-shrink-0'}`}
          title={collapsed ? 'Expand Story Tabs' : 'Collapse Story Tabs'}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* New Story Tab Button (Google Keep Compose Pill) */}
      <div className="p-3">
        <button
          onClick={onCreateStory}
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
              title={story.title}
            >
              {/* Active Chrome Left Pill Indicator */}
              {isActive && (
                <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-amber-500 transition-all" />
              )}

              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                    ACCENT_DOT[story.accentColor || 'default']
                  }`}
                />
                {!collapsed && (
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{story.title || 'Untitled Story'}</p>
                    <p className="text-[10px] opacity-75 truncate">
                      {story.chapters.length} ch • {totalWords} words
                    </p>
                  </div>
                )}
              </div>

              {!collapsed && openStories.length > 1 && (
                <button
                  onClick={(e) => onCloseTab(story.id, e)}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 transition-opacity"
                  title="Close Tab"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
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
              {filteredClosed.map((story) => (
                <div
                  key={story.id}
                  onClick={() => onSelectTab(story.id)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#5f6368] dark:text-[#9aa0a6] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] cursor-pointer transition-colors"
                >
                  <BookOpen className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
                  <span className="truncate">{story.title}</span>
                </div>
              ))}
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
                {user.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate">{user.displayName}</p>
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
              {user.displayName.charAt(0).toUpperCase()}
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
  );
};
