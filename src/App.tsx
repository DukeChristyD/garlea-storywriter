import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Sun,
  Moon,
  Send,
  Sparkles,
  Play,
  Eye,
  Edit2,
  ChevronDown,
  History,
  Maximize2,
  Minimize2,
  Share2,
} from 'lucide-react';
import {
  AppSettings,
  Chapter,
  CharacterProfile,
  FirebaseCustomConfig,
  Story,
  StoryAccentColor,
  StorySuggestion,
  StoryVersion,
  UserProfile,
} from './types/story';
import {
  initFirebase,
  signOutGoogle,
  subscribeToAuth,
} from './services/firebase';
import {
  createStarterStories,
  loadLocalStories,
  loadSettings,
  saveLocalStories,
  saveSettings,
  subscribeToCloudStories,
  syncStoryToCloud,
} from './services/storageService';
import { sendDiscordStoryNotification } from './services/discordService';
import {
  createStoryVersionSnapshot,
  getStoryVersions,
} from './services/versionService';
import { IntroLoginScreen, DiscordLogo } from './components/IntroLoginScreen';
import { ChromeTabSidebar } from './components/ChromeTabSidebar';
import { ChapterList } from './components/ChapterList';
import { StoryEditor } from './components/StoryEditor';
import { CharactersDrawer } from './components/CharactersDrawer';
import { SuggestionsDrawer } from './components/SuggestionsDrawer';
import { VersionHistoryModal } from './components/VersionHistoryModal';
import { SyncConflictModal } from './components/SyncConflictModal';
import { InkPlaytestModal } from './components/InkPlaytestModal';
import { FlowchartExportModal } from './components/FlowchartExportModal';
import { SettingsModal } from './components/SettingsModal';

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [stories, setStories] = useState<Story[]>([]);
  const [openTabIds, setOpenTabIds] = useState<string[]>([]);
  const [activeStoryId, setActiveStoryId] = useState<string | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [charactersOpen, setCharactersOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [playtestOpen, setPlaytestOpen] = useState(false);
  const [flowchartOpen, setFlowchartOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewMode, setViewMode] = useState<'sheet' | 'raw'>('sheet');
  const [previewDropdownOpen, setPreviewDropdownOpen] = useState(false);
  const previewDropdownRef = useRef<HTMLDivElement>(null);

  // Close preview dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (previewDropdownRef.current && !previewDropdownRef.current.contains(e.target as Node)) {
        setPreviewDropdownOpen(false);
      }
    };
    if (previewDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [previewDropdownOpen]);

  // Inline suggestion linking
  const [activeSuggestionQuote, setActiveSuggestionQuote] = useState<string>('');
  const [focusedSuggestionId, setFocusedSuggestionId] = useState<string | null>(null);

  const [versions, setVersions] = useState<StoryVersion[]>([]);
  const [remoteConflictStory, setRemoteConflictStory] = useState<Story | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const activeStoryRef = useRef<Story | null>(null);
  const unsavedRef = useRef<boolean>(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  // Apply Light / Dark Mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('sepia');
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
  }, [settings]);

  // Initialize Firebase & subscribe to Auth
  useEffect(() => {
    let unsubAuth = () => {};
    initFirebase(settings.firebaseConfig).then(() => {
      unsubAuth = subscribeToAuth((authenticatedUser) => {
        if (authenticatedUser) {
          setUser((prev) => ({
            ...authenticatedUser,
            discordServerName: prev?.discordServerName || '',
          }));
          setAuthError(null);
        }
      });
    });
    return () => unsubAuth();
  }, []);

  // Load initial stories once logged in
  useEffect(() => {
    if (!user) return;
    let initial = loadLocalStories();
    if (initial.length === 0) {
      initial = createStarterStories(user);
      saveLocalStories(initial);
    }
    setStories(initial);
    setOpenTabIds(initial.map((s) => s.id));
    setActiveStoryId(initial[0].id);
    setActiveChapterId(initial[0].chapters[0]?.id || '');

    // Subscribe to real-time Firebase Firestore changes
    if (!user.isDemo) {
      const unsubCloud = subscribeToCloudStories((cloudStories) => {
        if (cloudStories.length === 0) return;

        setStories((prevLocal) => {
          const currentActive = activeStoryRef.current;
          if (currentActive) {
            const remoteMatch = cloudStories.find((c) => c.id === currentActive.id);
            if (
              remoteMatch &&
              remoteMatch.revision > currentActive.revision &&
              remoteMatch.lastEditedBy?.uid !== user.uid
            ) {
              setRemoteConflictStory(remoteMatch);
            }
          }

          // Merge non-conflicting remote stories
          const mergedMap = new Map<string, Story>();
          prevLocal.forEach((s) => mergedMap.set(s.id, s));
          cloudStories.forEach((remote) => {
            const local = mergedMap.get(remote.id);
            if (!local || (remote.revision > local.revision && remote.id !== currentActive?.id)) {
              mergedMap.set(remote.id, remote);
            }
          });
          const merged = Array.from(mergedMap.values());
          saveLocalStories(merged);
          return merged;
        });
      });
      return () => unsubCloud();
    }
  }, [user]);

  const activeStory = stories.find((s) => s.id === activeStoryId) || stories[0] || null;
  activeStoryRef.current = activeStory;
  unsavedRef.current = hasUnsavedChanges;

  const activeChapter =
    activeStory?.chapters.find((c) => c.id === activeChapterId) ||
    activeStory?.chapters[0] ||
    null;

  // Fullscreen Toggle
  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard shortcuts: Alt+Tab / Alt+Enter for Fullscreen, Ctrl/Cmd+S for Save & Sync
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'Tab' || e.key === 'Enter')) {
        e.preventDefault();
        toggleFullscreen();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (activeStoryRef.current) {
          handleSaveAndSync('edited');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Discord SSO Authentication Handler (clean mock/prop interface ready for backend OAuth wiring)
  const handleDiscordSignIn = async () => {
    setAuthError(null);
    try {
      const discordUser: UserProfile = {
        uid: 'member_' + Math.random().toString(36).slice(2, 9),
        displayName: 'Story Writer',
        email: '',
        photoURL: '',
        isDemo: true,
        discordServerName: '',
      };
      setUser(discordUser);
      showToast(`Welcome to Garlea, ${discordUser.displayName}!`);
    } catch (err: any) {
      setAuthError(err?.message || 'Discord Sign-In failed.');
    }
  };

  const handleSaveFirebaseConfig = async (cfg: FirebaseCustomConfig) => {
    const updated = { ...settings, firebaseConfig: cfg };
    setSettings(updated);
    await initFirebase(cfg);
  };

  // Story & Chapter Mutations
  const updateStoryInState = (updater: (s: Story) => Story) => {
    if (!activeStory) return;
    setStories((prev) => {
      const next = prev.map((s) => (s.id === activeStory.id ? updater(s) : s));
      saveLocalStories(next);
      return next;
    });
    setHasUnsavedChanges(true);
  };

  const handleCreateStory = async () => {
    if (!user) return;
    const now = Date.now();
    const newChapId = `chap_${now}`;
    const newStory: Story = {
      id: `story_${now}`,
      title: 'Untitled Interactive Story',
      synopsis: 'A new branching narrative in Garlea.',
      accentColor: 'default',
      createdAt: now,
      createdBy: { uid: user.uid, name: user.displayName, email: user.email },
      updatedAt: now,
      lastEditedBy: { uid: user.uid, name: user.displayName, email: user.email },
      revision: 1,
      chapters: [
        {
          id: newChapId,
          title: 'Chapter 1: Beginning',
          order: 0,
          updatedAt: now,
          updatedBy: user.displayName,
          content: `=== start ===
Write your opening scene here...

* [First choice] -> next_scene

=== next_scene ===
The story continues.
-> END`,
        },
      ],
      characters: [],
      suggestions: [],
    };

    const nextStories = [newStory, ...stories];
    setStories(nextStories);
    saveLocalStories(nextStories);
    setOpenTabIds((prev) => [newStory.id, ...prev]);
    setActiveStoryId(newStory.id);
    setActiveChapterId(newChapId);
    setHasUnsavedChanges(false);

    await syncStoryToCloud(newStory, user.isDemo);
    await createStoryVersionSnapshot(newStory, user, 'Created & published new story');

    if (settings.discordWebhookUrl && settings.notifyOnUpload) {
      await sendDiscordStoryNotification({
        webhookUrl: settings.discordWebhookUrl,
        action: 'uploaded',
        userName: user.displayName,
        userEmail: user.email,
        storyTitle: newStory.title,
        chapterTitle: newStory.chapters[0].title,
        revision: 1,
      });
    }
    showToast('New story tab created & published!');
  };

  const handleSelectTab = (storyId: string) => {
    if (!openTabIds.includes(storyId)) {
      setOpenTabIds((prev) => [...prev, storyId]);
    }
    setActiveStoryId(storyId);
    const target = stories.find((s) => s.id === storyId);
    if (target && target.chapters.length > 0) {
      setActiveChapterId(target.chapters[0].id);
    }
  };

  const handleCloseTab = (storyId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const remaining = openTabIds.filter((id) => id !== storyId);
    setOpenTabIds(remaining);
    if (activeStoryId === storyId && remaining.length > 0) {
      handleSelectTab(remaining[0]);
    }
  };

  const handleSaveAndSync = async (action: 'uploaded' | 'edited') => {
    if (!activeStory || !user) return;
    setIsSaving(true);
    try {
      const now = Date.now();
      const updatedStory: Story = {
        ...activeStory,
        updatedAt: now,
        revision: activeStory.revision + 1,
        lastEditedBy: {
          uid: user.uid,
          name: user.displayName,
          email: user.email,
        },
      };

      setStories((prev) => {
        const next = prev.map((s) => (s.id === updatedStory.id ? updatedStory : s));
        saveLocalStories(next);
        return next;
      });

      await syncStoryToCloud(updatedStory, user.isDemo);
      const updatedVersions = await createStoryVersionSnapshot(
        updatedStory,
        user,
        `${action === 'uploaded' ? 'Published' : 'Updated'} (${
          activeChapter?.title || 'Story'
        })`
      );
      setVersions(updatedVersions);
      setHasUnsavedChanges(false);

      const totalWords = updatedStory.chapters.reduce(
        (acc, ch) => acc + ch.content.trim().split(/\s+/).filter(Boolean).length,
        0
      );

      if (
        settings.discordWebhookUrl &&
        ((action === 'uploaded' && settings.notifyOnUpload) ||
          (action === 'edited' && settings.notifyOnEdit))
      ) {
        const res = await sendDiscordStoryNotification({
          webhookUrl: settings.discordWebhookUrl,
          action,
          userName: user.displayName,
          userEmail: user.email,
          storyTitle: updatedStory.title,
          chapterTitle: activeChapter?.title,
          wordCount: totalWords,
          revision: updatedStory.revision,
        });
        if (res.ok) {
          showToast(`Published v${updatedStory.revision} & alerted Discord!`);
        } else {
          showToast(`Published v${updatedStory.revision} (Discord: ${res.error})`);
        }
      } else {
        showToast(`Published revision v${updatedStory.revision}`);
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Chapter actions
  const handleAddChapter = () => {
    if (!activeStory || !user) return;
    const newChap: Chapter = {
      id: `chap_${Date.now()}`,
      title: `Chapter ${activeStory.chapters.length + 1}`,
      order: activeStory.chapters.length,
      updatedAt: Date.now(),
      updatedBy: user.displayName,
      content: `=== start ===
Continue your story...
-> END`,
    };
    updateStoryInState((s) => ({
      ...s,
      chapters: [...s.chapters, newChap],
    }));
    setActiveChapterId(newChap.id);
  };

  const handleRenameChapter = (chapId: string, newTitle: string) => {
    updateStoryInState((s) => ({
      ...s,
      chapters: s.chapters.map((c) => (c.id === chapId ? { ...c, title: newTitle } : c)),
    }));
  };

  const handleDeleteChapter = (chapId: string) => {
    if (!activeStory || activeStory.chapters.length <= 1) return;
    const filtered = activeStory.chapters.filter((c) => c.id !== chapId);
    updateStoryInState((s) => ({ ...s, chapters: filtered }));
    if (activeChapterId === chapId) {
      setActiveChapterId(filtered[0].id);
    }
  };

  const handleMoveChapter = (chapId: string, direction: 'up' | 'down') => {
    if (!activeStory) return;
    const idx = activeStory.chapters.findIndex((c) => c.id === chapId);
    if (idx < 0) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= activeStory.chapters.length) return;
    const copy = [...activeStory.chapters];
    const [removed] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, removed);
    updateStoryInState((s) => ({ ...s, chapters: copy }));
  };

  // Characters & Suggestions
  const handleAddCharacter = (char: CharacterProfile) => {
    updateStoryInState((s) => ({ ...s, characters: [char, ...s.characters] }));
  };

  const handleDeleteCharacter = (id: string) => {
    updateStoryInState((s) => ({
      ...s,
      characters: s.characters.filter((c) => c.id !== id),
    }));
  };

  const handleAddSuggestion = (sug: StorySuggestion) => {
    updateStoryInState((s) => ({ ...s, suggestions: [sug, ...s.suggestions] }));
  };

  const handleToggleSuggestion = (id: string) => {
    updateStoryInState((s) => ({
      ...s,
      suggestions: s.suggestions.map((sug) =>
        sug.id === id
          ? { ...sug, status: sug.status === 'open' ? 'resolved' : 'open' }
          : sug
      ),
    }));
  };

  const handleDeleteSuggestion = (id: string) => {
    updateStoryInState((s) => ({
      ...s,
      suggestions: s.suggestions.filter((sug) => sug.id !== id),
    }));
  };

  // Open 7-Day Version History
  const handleOpenHistory = async () => {
    if (!activeStory) return;
    const list = await getStoryVersions(activeStory.id);
    setVersions(list);
    setHistoryOpen(true);
  };

  const handleRollbackVersion = async (version: StoryVersion) => {
    if (!activeStory || !user) return;
    const rolledStory: Story = {
      ...activeStory,
      title: version.title,
      synopsis: version.synopsis,
      chapters: JSON.parse(JSON.stringify(version.chapters)),
      updatedAt: Date.now(),
      revision: activeStory.revision + 1,
      lastEditedBy: {
        uid: user.uid,
        name: user.displayName,
        email: user.email,
      },
    };
    setStories((prev) => {
      const next = prev.map((s) => (s.id === rolledStory.id ? rolledStory : s));
      saveLocalStories(next);
      return next;
    });
    setActiveChapterId(rolledStory.chapters[0]?.id || '');
    setHasUnsavedChanges(false);

    await syncStoryToCloud(rolledStory, user.isDemo);
    await createStoryVersionSnapshot(
      rolledStory,
      user,
      `Rolled back to ${new Date(version.timestamp).toLocaleString()}`
    );

    if (settings.discordWebhookUrl) {
      await sendDiscordStoryNotification({
        webhookUrl: settings.discordWebhookUrl,
        action: 'rolled_back',
        userName: user.displayName,
        userEmail: user.email,
        storyTitle: rolledStory.title,
        revision: rolledStory.revision,
      });
    }
    showToast('Story rolled back to selected snapshot!');
  };

  // Accept Remote Firebase Sync
  const handleSyncRemoteStory = (remote: Story) => {
    setStories((prev) => {
      const next = prev.map((s) => (s.id === remote.id ? remote : s));
      saveLocalStories(next);
      return next;
    });
    setActiveChapterId(remote.chapters[0]?.id || '');
    setRemoteConflictStory(null);
    setHasUnsavedChanges(false);
    showToast(`Synced latest changes from ${remote.lastEditedBy?.name || 'Firebase'}!`);
  };

  const handleChangeStoryAccent = (accent: StoryAccentColor) => {
    updateStoryInState((s) => ({ ...s, accentColor: accent }));
  };

  // Gate: Intro -> Discord SSO Single Login
  if (!user) {
    return (
      <IntroLoginScreen
        theme={settings.theme}
        onToggleTheme={() =>
          setSettings({ ...settings, theme: settings.theme === 'light' ? 'dark' : 'light' })
        }
        onDiscordSignIn={handleDiscordSignIn}
        onEnterDemoMode={(demoUser) => {
          setUser(demoUser);
          showToast('Entered Garlea Sandbox Preview');
        }}
        discordServerPlaceholder=""
        authError={authError}
      />
    );
  }

  const activeDiscordServer = user.discordServerName || '';

  return (
    <div
      className={`h-screen w-screen flex overflow-hidden bg-[#f8f9fa] dark:bg-[#17181b] text-[#202124] dark:text-[#e8eaed] ${
        isFullscreen ? 'fixed inset-0 z-40' : ''
      }`}
    >
      {/* Left Chrome / Opera Style Story Tab Bar (Hidden in Zen Fullscreen) */}
      {!isFullscreen && (
        <ChromeTabSidebar
          stories={stories}
          openTabIds={openTabIds}
          activeStoryId={activeStory?.id || null}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          onSelectTab={handleSelectTab}
          onCloseTab={handleCloseTab}
          onCreateStory={handleCreateStory}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          user={user}
          onSignOut={async () => {
            await signOutGoogle();
            setUser(null);
          }}
        />
      )}

      {/* Right Main Workspace */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Unified Single-Row Top Navbar: Server Pill v | Preview v | Raw Ink/Sheet View ... History | Theme Toggle | Fullscreen | Publish */}
        <header className="h-14 px-5 border-b border-gray-200/80 dark:border-gray-800 bg-white dark:bg-[#202124] flex items-center justify-between flex-shrink-0 z-20">
          {/* Left: Server Pill with Dropdown | Divider | Preview Dropdown | Raw Ink/Sheet View Toggle */}
          <div className="flex items-center gap-3">
            {/* Active Discord Server Pill with Chevron */}
            <button
              onClick={() => {
                const next = prompt('Enter Discord Server Workspace Name:', activeDiscordServer);
                if (next !== null) {
                  setUser({ ...user, discordServerName: next.trim() });
                }
              }}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#5865F2]/10 dark:bg-[#5865F2]/20 border border-[#5865F2]/25 text-[#5865F2] dark:text-[#7983f5] text-xs font-semibold shadow-sm hover:bg-[#5865F2]/15 transition-colors cursor-pointer"
              title="Click to set or change Discord Server Name"
            >
              <DiscordLogo className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate max-w-[180px]">
                {activeDiscordServer || 'Connect Server'}
              </span>
              <ChevronDown className="w-3 h-3 flex-shrink-0 opacity-70" />
            </button>

            {/* Subtle Vertical Divider */}
            <div className="h-5 w-px bg-gray-200 dark:bg-gray-700" />

            {/* Preview Dropdown (Play Story + Flowchart Export) */}
            <div ref={previewDropdownRef} className="relative">
              <button
                onClick={() => setPreviewDropdownOpen(!previewDropdownOpen)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-semibold transition-colors"
                title="Preview Story or Export Flowchart"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Preview</span>
                <ChevronDown className="w-3 h-3" />
              </button>

              {previewDropdownOpen && (
                <div className="absolute top-full left-0 mt-1.5 w-52 py-1.5 rounded-xl bg-white dark:bg-[#28292d] border border-gray-200 dark:border-gray-700 shadow-keep-hover z-50 animate-scale-in">
                  <button
                    onClick={() => {
                      setPlaytestOpen(true);
                      setPreviewDropdownOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2.5 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 text-emerald-500" />
                    <div>
                      <div>Play Story</div>
                      <div className="text-[10px] font-normal text-[#5f6368] dark:text-[#9aa0a6]">Kindle-style reader</div>
                    </div>
                  </button>
                  <div className="mx-3 my-1 h-px bg-gray-200/80 dark:border-gray-700/80" />
                  <button
                    onClick={() => {
                      setFlowchartOpen(true);
                      setPreviewDropdownOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2.5 transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5 text-violet-500" />
                    <div>
                      <div>Flowchart Export</div>
                      <div className="text-[10px] font-normal text-[#5f6368] dark:text-[#9aa0a6]">Excalidraw-style graph</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Toggle View: Sheet vs Raw Ink */}
            <button
              onClick={() => setViewMode(viewMode === 'sheet' ? 'raw' : 'sheet')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors border ${
                viewMode === 'raw'
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400'
                  : 'bg-black/[0.03] dark:bg-white/[0.05] border-transparent hover:bg-black/[0.06] text-[#5f6368] dark:text-[#9aa0a6]'
              }`}
              title="Toggle between Sheet View and Raw Ink editor"
            >
              {viewMode === 'raw' ? (
                <>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Sheet View</span>
                </>
              ) : (
                <>
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>Raw Ink</span>
                </>
              )}
            </button>
          </div>

          {/* Right: History | Theme Toggle | Fullscreen Toggle | Publish Button */}
          <div className="flex items-center gap-2">
            {/* 7-Day Version History */}
            <button
              onClick={handleOpenHistory}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-700 hover:border-violet-400 text-xs font-semibold transition-colors"
              title="7-Day Version History & Rollback"
            >
              <History className="w-3.5 h-3.5 text-violet-500" />
              <span className="hidden sm:inline">History</span>
            </button>

            {/* Single Dynamic Light / Dark Mode Toggle */}
            <button
              onClick={() =>
                setSettings({
                  ...settings,
                  theme: settings.theme === 'light' ? 'dark' : 'light',
                })
              }
              className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] transition-colors"
              title="Toggle Light / Dark Mode"
            >
              {settings.theme === 'light' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4 text-amber-400" />
              )}
            </button>

            {/* Fullscreen Toggle */}
            <button
              onClick={toggleFullscreen}
              className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] transition-colors"
              title={isFullscreen ? 'Exit Fullscreen' : 'Zen Fullscreen'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            {/* Publish Button with paper airplane icon */}
            {activeStory && (
              <button
                onClick={() =>
                  handleSaveAndSync(
                    activeStory.revision === 1 && hasUnsavedChanges ? 'uploaded' : 'edited'
                  )
                }
                disabled={isSaving}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-all duration-150 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60"
                title="Publish revision & notify Discord"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Publishing...' : 'Publish'}</span>
              </button>
            )}
          </div>
        </header>

        {/* Active Story Workspace Area */}
        {activeStory && activeChapter ? (
          <div className="flex-1 flex overflow-hidden relative">
            {/* Left/Center Editor Column (Story Editor Canvas + Bottom Horizontal Chapters Dock) */}
            <div className="flex-1 flex flex-col h-full overflow-hidden relative">
              <div className="flex-1 flex overflow-hidden relative">
                <StoryEditor
                  story={activeStory}
                  activeChapter={activeChapter}
                  settings={settings}
                  isFullscreen={isFullscreen}
                  isSaving={isSaving}
                  hasUnsavedChanges={hasUnsavedChanges}
                  viewMode={viewMode}
                  charactersOpen={charactersOpen}
                  onToggleFullscreen={toggleFullscreen}
                  onUpdateStoryMeta={(title, synopsis) =>
                    updateStoryInState((s) => ({ ...s, title, synopsis }))
                  }
                  onUpdateChapterContent={(content) =>
                    updateStoryInState((s) => ({
                      ...s,
                      chapters: s.chapters.map((c) =>
                        c.id === activeChapter.id
                          ? {
                              ...c,
                              content,
                              updatedAt: Date.now(),
                              updatedBy: user.displayName || 'Writer',
                            }
                          : c
                      ),
                    }))
                  }
                  onOpenCharacters={() => {
                    setCharactersOpen(true);
                    setSuggestionsOpen(false);
                  }}
                  onOpenSuggestions={(quote) => {
                    if (quote) {
                      setActiveSuggestionQuote(quote);
                    }
                    setSuggestionsOpen(true);
                    setCharactersOpen(false);
                  }}
                  onFocusSuggestion={(id) => {
                    setFocusedSuggestionId(id);
                    setSuggestionsOpen(true);
                    setCharactersOpen(false);
                  }}
                />
              </div>

              {/* Horizontal Collapsible Bottom Chapters Dock (ALWAYS visible, including in Fullscreen!) */}
              <ChapterList
                chapters={activeStory.chapters}
                activeChapterId={activeChapter.id}
                onSelectChapter={(id) => setActiveChapterId(id)}
                onAddChapter={handleAddChapter}
                onRenameChapter={handleRenameChapter}
                onDeleteChapter={handleDeleteChapter}
                onMoveChapter={handleMoveChapter}
              />
            </div>

            {/* Right Side Slide-Over Drawers (Full Height Beside Editor & Chapters Dock - Never Overlaps!) */}
            <CharactersDrawer
              isOpen={charactersOpen}
              onClose={() => setCharactersOpen(false)}
              onOpen={() => {
                setCharactersOpen(true);
                setSuggestionsOpen(false);
              }}
              characters={activeStory.characters}
              currentUserName={user.displayName || 'Writer'}
              onAddCharacter={handleAddCharacter}
              onDeleteCharacter={handleDeleteCharacter}
            />

            <SuggestionsDrawer
              isOpen={suggestionsOpen}
              onClose={() => setSuggestionsOpen(false)}
              onOpen={() => {
                setSuggestionsOpen(true);
                setCharactersOpen(false);
              }}
              suggestions={activeStory.suggestions}
              chapters={activeStory.chapters}
              activeChapterId={activeChapter.id}
              currentUser={user}
              initialQuote={activeSuggestionQuote}
              onClearInitialQuote={() => setActiveSuggestionQuote('')}
              onAddSuggestion={handleAddSuggestion}
              onToggleStatus={handleToggleSuggestion}
              onDeleteSuggestion={handleDeleteSuggestion}
              focusedId={focusedSuggestionId}
            />
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center text-sm text-[#5f6368]">
            Create or select a story tab on the left to start writing.
          </div>
        )}
      </div>

      {/* Modals */}
      <VersionHistoryModal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        versions={versions}
        onRollback={handleRollbackVersion}
      />

      <SyncConflictModal
        remoteStory={remoteConflictStory}
        onSyncNow={handleSyncRemoteStory}
        onKeepLocal={() => setRemoteConflictStory(null)}
      />

      {activeStory && (
        <FlowchartExportModal
          isOpen={flowchartOpen}
          onClose={() => setFlowchartOpen(false)}
          storyTitle={activeStory.title}
          chapters={activeStory.chapters}
        />
      )}

      {activeStory && activeChapter && (
        <InkPlaytestModal
          isOpen={playtestOpen}
          onClose={() => setPlaytestOpen(false)}
          storyTitle={activeStory.title}
          chapter={activeChapter}
        />
      )}

      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={setSettings}
        storyAccent={activeStory?.accentColor || 'default'}
        onChangeStoryAccent={handleChangeStoryAccent}
        userName={user.displayName}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-full bg-[#202124] dark:bg-white text-white dark:text-[#202124] text-xs font-semibold shadow-lg flex items-center gap-2 animate-scale-in">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 dark:text-amber-600" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default App;
