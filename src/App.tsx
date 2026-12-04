import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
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
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  X,
  Save,
  Check,
  Palette,
  Sliders,
  Keyboard,
  Search,
  Menu,
} from 'lucide-react';
import { THEMES, getThemeDefinition, isDarkTheme } from './constants/themes';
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
  signInAnonymouslyWithFirebase,
  signOutCurrentUser,
  subscribeToAuth,
} from './services/firebase';
import {
  loadLocalStories,
  loadSettings,
  saveLocalStories,
  saveSettings,
  subscribeToCloudStories,
  syncStoryToCloud,
  deleteStoryFromCloud,
} from './services/storageService';
import { completeDiscordSignIn, beginDiscordSignIn, sendDiscordStoryNotification, sendGarleaPublishWebhook } from './services/discordService';
import { getFirebaseInstances } from './services/firebase';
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
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { AmbientSprintWidget } from './components/AmbientSprintWidget';
import { SplitPlaytestPane } from './components/SplitPlaytestPane';
import { ExportStudioModal } from './components/ExportStudioModal';
import { ConfirmationModal } from './components/ConfirmationModal';
import {
  ChapterCollaboration,
  CollaboratorPresence,
  createPresenceSessionId,
  removeCollaboratorPresence,
  setCollaboratorPresence,
  subscribeToCollaboratorPresence,
} from './services/collaborationService';

export function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const testAuthEnabled = import.meta.env.VITE_ENABLE_TEST_AUTH === 'true';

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
  const [splitPlaytestOpen, setSplitPlaytestOpen] = useState(false);
  const [exportStudioOpen, setExportStudioOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [highlightedLineIdx, setHighlightedLineIdx] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewMode, setViewMode] = useState<'sheet' | 'raw'>('sheet');
  const [previewDropdownOpen, setPreviewDropdownOpen] = useState(false);
  const previewDropdownRef = useRef<HTMLDivElement>(null);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const themeDropdownRef = useRef<HTMLDivElement>(null);

  // Close header dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (previewDropdownRef.current && !previewDropdownRef.current.contains(e.target as Node)) {
        setPreviewDropdownOpen(false);
      }
      if (themeDropdownRef.current && !themeDropdownRef.current.contains(e.target as Node)) {
        setThemeDropdownOpen(false);
      }
    };
    if (previewDropdownOpen || themeDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [previewDropdownOpen, themeDropdownOpen]);

  // Inline suggestion linking
  const [activeSuggestionQuote, setActiveSuggestionQuote] = useState<string>('');
  const [activeSuggestionLineIdx, setActiveSuggestionLineIdx] = useState<number | undefined>(undefined);
  const [activeSuggestionRange, setActiveSuggestionRange] = useState<{ start: number; end: number } | null>(null);
  const [focusedSuggestionId, setFocusedSuggestionId] = useState<string | null>(null);

  const [versions, setVersions] = useState<StoryVersion[]>([]);
  const [remoteConflictStory, setRemoteConflictStory] = useState<Story | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [draftDirtyIds, setDraftDirtyIds] = useState<string[]>([]);
  const [cloudSaveStates, setCloudSaveStates] = useState<Record<string, 'saving' | 'error'>>({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [collaborators, setCollaborators] = useState<CollaboratorPresence[]>([]);
  const collaborationRef = useRef<ChapterCollaboration | null>(null);
  const presenceSessionRef = useRef(createPresenceSessionId());
  const presenceCursorRef = useRef(0);
  const presencePointerRef = useRef<{ x: number; y: number; visible?: boolean }>({ x: 0, y: 0, visible: false });
  const presenceEditingRef = useRef(false);
  const presenceLineIdxRef = useRef(0);
  const presenceThrottleTimerRef = useRef<number | null>(null);
  const lastPresenceSendTimeRef = useRef(0);

  // Confirmation Modals State
  const [publishModalOpen, setPublishModalOpen] = useState(false);
  const [announceModalOpen, setAnnounceModalOpen] = useState(false);
  const [storyToDelete, setStoryToDelete] = useState<Story | null>(null);

  // React Toast Queue State
  const [toasts, setToasts] = useState<
    Array<{
      id: string;
      message: string;
      type: 'success' | 'info' | 'error' | 'warning';
    }>
  >([]);

  // Local Undo/Redo fallback stacks when Yjs collaboration is inactive
  const localHistoryRef = useRef<Record<string, { undo: string[]; redo: string[] }>>({});
  const [historyTick, setHistoryTick] = useState(0);

  const activeStoryRef = useRef<Story | null>(null);
  const unsavedRef = useRef<boolean>(false);

  const showToast = useCallback(
    (msg: string, type: 'success' | 'info' | 'error' | 'warning' = 'success') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message: msg, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  // Apply Theme class & CSS custom properties on <html>
  useEffect(() => {
    const root = document.documentElement;
    const activeTheme = getThemeDefinition(settings.theme);
    root.setAttribute('data-theme', activeTheme.id);
    root.classList.remove('sepia');
    if (activeTheme.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
  }, [settings]);

  // Initialize Firebase & subscribe to Auth
  useEffect(() => {
    // Bootstrap from VITE_FIREBASE_* so stale local settings cannot override the project env.
    let unsubscribe = () => {};
    initFirebase().then(async () => {
      try {
        const { auth } = getFirebaseInstances();
        if (auth) {
          const discordUser = await completeDiscordSignIn(auth);
          if (discordUser) {
            localStorage.setItem('garlea_discord_profile_v1', JSON.stringify(discordUser));
            setUser(discordUser);
          }
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Discord Sign-In failed.');
      }
      unsubscribe = subscribeToAuth((firebaseUser) => {
        if (!firebaseUser) {
          localStorage.removeItem('garlea_discord_profile_v1');
          setUser(null);
          return;
        }
        try {
          const cached = JSON.parse(localStorage.getItem('garlea_discord_profile_v1') || 'null') as UserProfile | null;
          if (cached?.uid === firebaseUser.uid) {
            setUser(cached);
          }
        } catch {
          localStorage.removeItem('garlea_discord_profile_v1');
        }
      });
    });
    return () => unsubscribe();
  }, []);

  // Load initial stories once logged in
  useEffect(() => {
    if (!user) return;
    const initial = loadLocalStories();
    setStories(initial);
    setOpenTabIds(initial.map((s) => s.id));
    setActiveStoryId(initial[0]?.id || null);
    setActiveChapterId(initial[0]?.chapters[0]?.id || '');

    // Subscribe to real-time Firebase Firestore changes
    const unsubCloud = subscribeToCloudStories((cloudStories) => {
        if (!activeStoryRef.current && cloudStories.length > 0) {
          const first = cloudStories[0];
          setActiveStoryId(first.id);
          setActiveChapterId(first.chapters[0]?.id || '');
          setOpenTabIds(cloudStories.map((story) => story.id));
        }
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
            if (!local || (remote.updatedAt > local.updatedAt && remote.id !== currentActive?.id)) {
              mergedMap.set(remote.id, remote);
            }
          });
          const merged = Array.from(mergedMap.values());
          saveLocalStories(merged);
          return merged;
        });
    });
    return () => unsubCloud();
  }, [user]);

  const activeStory = stories.find((s) => s.id === activeStoryId) || stories[0] || null;
  const activeDraftDirty = Boolean(activeStory && draftDirtyIds.includes(activeStory.id));
  const activeIsSaving = Boolean(activeStory && cloudSaveStates[activeStory.id] === 'saving');
  const activeSaveFailed = Boolean(activeStory && cloudSaveStates[activeStory.id] === 'error');
  activeStoryRef.current = activeStory;
  unsavedRef.current = hasUnsavedChanges;

  const activeChapter =
    activeStory?.chapters.find((c) => c.id === activeChapterId) ||
    activeStory?.chapters[0] ||
    null;

  const syncPresence = useCallback(
    (forceImmediate = false) => {
      if (!user || !activeStory || !activeChapter) return;
      const now = Date.now();
      const timeSinceLast = now - lastPresenceSendTimeRef.current;

      const runUpdate = () => {
        lastPresenceSendTimeRef.current = Date.now();
        if (presenceThrottleTimerRef.current !== null) {
          window.clearTimeout(presenceThrottleTimerRef.current);
          presenceThrottleTimerRef.current = null;
        }
        void setCollaboratorPresence(
          activeStory.id,
          activeChapter.id,
          user,
          presenceSessionRef.current,
          presenceCursorRef.current,
          presencePointerRef.current.x,
          presencePointerRef.current.y,
          presenceEditingRef.current,
          presenceLineIdxRef.current,
          presencePointerRef.current.visible ?? true
        );
      };

      if (forceImmediate || timeSinceLast >= 80) {
        runUpdate();
      } else if (presenceThrottleTimerRef.current === null) {
        presenceThrottleTimerRef.current = window.setTimeout(runUpdate, 80 - timeSinceLast);
      }
    },
    [user, activeStory?.id, activeChapter?.id]
  );

  useEffect(() => {
    if (!user || !activeStory || !activeChapter) {
      setCollaborators([]);
      return;
    }

    const storyId = activeStory.id;
    const chapterId = activeChapter.id;
    const sessionId = presenceSessionRef.current;

    const collaboration = new ChapterCollaboration({
      storyId,
      chapterId,
      initialContent: activeChapter.content,
      onContentChange: (content) => {
        setStories((previous) => {
          let changed = false;
          const next = previous.map((story) => {
            if (story.id !== storyId) return story;
            const nextChapters = story.chapters.map((chapter) => {
              if (chapter.id !== chapterId || chapter.content === content) return chapter;
              changed = true;
              return {
                ...chapter,
                content,
                updatedAt: Date.now(),
                updatedBy: user.displayName || 'Writer',
              };
            });
            return changed ? { ...story, chapters: nextChapters } : story;
          });
          if (changed) saveLocalStories(next);
          return changed ? next : previous;
        });
        setHasUnsavedChanges(true);
        setDraftDirtyIds((ids) => ids.includes(storyId) ? ids : [...ids, storyId]);
      },
    });
    collaborationRef.current = collaboration;

    const unsubscribePresence = subscribeToCollaboratorPresence(
      storyId,
      setCollaborators,
      (error) => console.error('Collaborator presence sync failed:', error)
    );

    syncPresence(true);
    const heartbeat = window.setInterval(() => {
      syncPresence(true);
    }, 15_000);

    return () => {
      if (presenceThrottleTimerRef.current !== null) {
        window.clearTimeout(presenceThrottleTimerRef.current);
        presenceThrottleTimerRef.current = null;
      }
      window.clearInterval(heartbeat);
      unsubscribePresence();
      void removeCollaboratorPresence(storyId, sessionId);
      collaboration.destroy();
      collaborationRef.current = null;
    };
  }, [user, activeStory?.id, activeChapter?.id, syncPresence]);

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

  const updateChapterContentById = useCallback(
    (chapterId: string, content: string, recordLocalHistory = true) => {
      if (!activeStoryRef.current || !user) return;
      if (chapterId === activeChapter?.id && collaborationRef.current) {
        collaborationRef.current.setText(content);
        setHistoryTick((t) => t + 1);
        return;
      }

      const prevChapter = activeStoryRef.current.chapters.find((c) => c.id === chapterId);
      if (recordLocalHistory && prevChapter && prevChapter.content !== content) {
        const entry = localHistoryRef.current[chapterId] || { undo: [], redo: [] };
        entry.undo = [...entry.undo.slice(-49), prevChapter.content];
        entry.redo = [];
        localHistoryRef.current[chapterId] = entry;
        setHistoryTick((t) => t + 1);
      }

      setStories((prev) => {
        const next = prev.map((s) =>
          s.id === activeStoryRef.current?.id
            ? {
                ...s,
                updatedAt: Date.now(),
                lastEditedBy: { uid: user.uid, name: user.displayName, email: user.email },
                chapters: s.chapters.map((c) =>
                  c.id === chapterId
                    ? {
                        ...c,
                        content,
                        updatedAt: Date.now(),
                        updatedBy: user.displayName || 'Writer',
                      }
                    : c
                ),
              }
            : s
        );
        saveLocalStories(next);
        return next;
      });
      setDraftDirtyIds((ids) =>
        activeStoryRef.current && !ids.includes(activeStoryRef.current.id)
          ? [...ids, activeStoryRef.current.id]
          : ids
      );
      setHasUnsavedChanges(true);
    },
    [activeChapter?.id, user]
  );

  const handleUndo = useCallback(() => {
    if (!activeChapter) return;
    if (collaborationRef.current) {
      if (collaborationRef.current.undo()) {
        setHistoryTick((t) => t + 1);
        showToast('Undid last edit', 'info');
      }
      return;
    }
    const entry = localHistoryRef.current[activeChapter.id];
    if (!entry || entry.undo.length === 0) return;
    const previous = entry.undo[entry.undo.length - 1];
    entry.undo = entry.undo.slice(0, -1);
    entry.redo = [...entry.redo, activeChapter.content];
    updateChapterContentById(activeChapter.id, previous, false);
    setHistoryTick((t) => t + 1);
    showToast('Undid last edit', 'info');
  }, [activeChapter, showToast, updateChapterContentById]);

  const handleRedo = useCallback(() => {
    if (!activeChapter) return;
    if (collaborationRef.current) {
      if (collaborationRef.current.redo()) {
        setHistoryTick((t) => t + 1);
        showToast('Redid edit', 'info');
      }
      return;
    }
    const entry = localHistoryRef.current[activeChapter.id];
    if (!entry || entry.redo.length === 0) return;
    const nextContent = entry.redo[entry.redo.length - 1];
    entry.redo = entry.redo.slice(0, -1);
    entry.undo = [...entry.undo, activeChapter.content];
    updateChapterContentById(activeChapter.id, nextContent, false);
    setHistoryTick((t) => t + 1);
    showToast('Redid edit', 'info');
  }, [activeChapter, showToast, updateChapterContentById]);

  const canUndo = Boolean(
    activeChapter &&
      (collaborationRef.current
        ? collaborationRef.current.canUndo()
        : (localHistoryRef.current[activeChapter.id]?.undo.length || 0) > 0)
  );
  const canRedo = Boolean(
    activeChapter &&
      (collaborationRef.current
        ? collaborationRef.current.canRedo()
        : (localHistoryRef.current[activeChapter.id]?.redo.length || 0) > 0)
  );
  void historyTick;

  const handleJumpToKnot = useCallback(
    (chapterId: string, knotName: string, lineIdx: number) => {
      setActiveChapterId(chapterId);
      setHighlightedLineIdx(lineIdx);
      window.setTimeout(() => {
        setHighlightedLineIdx((curr) => (curr === lineIdx ? null : curr));
      }, 2800);
      showToast(`Jumped to "${knotName.replace(/_/g, ' ')}"`, 'info');
    },
    [showToast]
  );

  // Keyboard shortcuts: Alt+Tab/Enter Fullscreen, Ctrl+S Save, Ctrl+K Command Palette, Ctrl+F Find, Ctrl+Z/Shift+Z Undo/Redo, ? Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if (e.altKey && (e.key === 'Tab' || e.key === 'Enter')) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (activeStoryRef.current) {
          handleSaveAndSync('edited');
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        if (activeStoryRef.current) {
          e.preventDefault();
          setFindOpen(true);
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (!commandPaletteOpen && !settingsOpen && !historyOpen && !flowchartOpen && !playtestOpen) {
          e.preventDefault();
          if (e.shiftKey) {
            handleRedo();
          } else {
            handleUndo();
          }
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        if (!commandPaletteOpen && !settingsOpen && !historyOpen && !flowchartOpen && !playtestOpen) {
          e.preventDefault();
          handleRedo();
        }
        return;
      }
      if (e.key === '?' && !isTyping && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Start the configured Discord implicit OAuth flow.
  const handleDiscordSignIn = async () => {
    setAuthError(null);
    try {
      beginDiscordSignIn();
    } catch (err: any) {
      setAuthError(err?.message || 'Discord Sign-In failed.');
    }
  };

  const handleTestSignIn = async () => {
    if (!testAuthEnabled) return;
    setAuthError(null);
    try {
      const credential = await signInAnonymouslyWithFirebase();
      const testProfile: UserProfile = {
        uid: credential.user.uid,
        displayName: `Test Writer ${credential.user.uid.slice(0, 6)}`,
        email: '',
        photoURL: '',
        discordServerId: 'test-workspace',
        discordServerName: 'Test Workspace',
      };
      localStorage.setItem('garlea_discord_profile_v1', JSON.stringify(testProfile));
      setUser(testProfile);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Test sign-in failed.');
    }
  };

  const handleSaveFirebaseConfig = async (cfg: FirebaseCustomConfig) => {
    const updated = { ...settings, firebaseConfig: cfg };
    setSettings(updated);
    await initFirebase(cfg);
  };

  // Story & Chapter Mutations
  const updateStoryInState = (updater: (s: Story) => Story, immediateCloudSync = false) => {
    if (!activeStory) return;
    const changedStory = updater(activeStory);
    const updatedStory = {
      ...changedStory,
      updatedAt: Date.now(),
      lastEditedBy: { uid: user?.uid || changedStory.lastEditedBy.uid, name: user?.displayName || changedStory.lastEditedBy.name, email: user?.email || changedStory.lastEditedBy.email },
    };
    setStories((prev) => {
      const next = prev.map((s) => (s.id === activeStory.id ? updatedStory : s));
      saveLocalStories(next);
      return next;
    });
    setHasUnsavedChanges(true);
    setCloudSaveStates((states) => { const next = { ...states }; delete next[updatedStory.id]; return next; });
    setDraftDirtyIds((ids) => ids.includes(updatedStory.id) ? ids : [...ids, updatedStory.id]);
    if (user && immediateCloudSync) {
      setCloudSaveStates((states) => ({ ...states, [updatedStory.id]: 'saving' }));
      void syncStoryToCloud(updatedStory).then(() => {
        if (activeStoryRef.current?.id === updatedStory.id && activeStoryRef.current.updatedAt === updatedStory.updatedAt) {
          setCloudSaveStates((states) => { const next = { ...states }; delete next[updatedStory.id]; return next; });
          setHasUnsavedChanges(false);
          setDraftDirtyIds((ids) => ids.filter((id) => id !== updatedStory.id));
        } else {
          setCloudSaveStates((states) => { const next = { ...states }; delete next[updatedStory.id]; return next; });
        }
      }).catch((error) => {
        console.error('Story sync failed:', error);
        setCloudSaveStates((states) => ({ ...states, [updatedStory.id]: 'error' }));
      });
    }
  };

  const handleSaveDraft = async () => {
    if (!activeStory || !user) return;
    const storyToSave = activeStory;
    const storyId = storyToSave.id;
    setCloudSaveStates((states) => ({ ...states, [storyId]: 'saving' }));
    try {
      await syncStoryToCloud(storyToSave);
      setCloudSaveStates((states) => { const next = { ...states }; delete next[storyId]; return next; });
      setHasUnsavedChanges(false);
      setDraftDirtyIds((current) => current.filter((id) => id !== storyId));
      showToast(`“${storyToSave.title}” draft saved to Firebase. Nothing was published.`);
    } catch (error) {
      setCloudSaveStates((states) => ({ ...states, [storyId]: 'error' }));
      showToast(`Draft remains on this device. Firebase save failed: ${error instanceof Error ? error.message : 'network error'}`, 'warning');
    }
  };

  const handleCreateStory = async (title?: string, color?: StoryAccentColor) => {
    if (!user) return;
    const now = Date.now();
    const newChapId = `chap_${now}`;
    const newStory: Story = {
      id: `story_${now}`,
      title: title?.trim() || 'Untitled Story',
      synopsis: '',
      accentColor: color || 'default',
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

    await syncStoryToCloud(newStory);
    await createStoryVersionSnapshot(newStory, user, 'Created & published new story');

    if (settings.discordWebhookUrl && settings.notifyOnUpload) {
      await sendDiscordStoryNotification({
        webhookUrl: settings.discordWebhookUrl,
        action: 'uploaded',
        userName: user.displayName,
        discordUsername: user.discordUsername,
        userEmail: user.email,
        storyTitle: newStory.title,
        chapterTitle: newStory.chapters[0].title,
        revision: 1,
      });
    }
    showToast('New story tab created & published!');
  };

  const handleDeleteStory = (storyId: string) => {
    const target = stories.find((s) => s.id === storyId);
    if (!target) return;
    setStoryToDelete(target);
  };

  const confirmDeleteStory = async (target: Story) => {
    const storyId = target.id;
    const nextStories = stories.filter((s) => s.id !== storyId);
    setStories(nextStories);
    saveLocalStories(nextStories);

    const nextOpenTabs = openTabIds.filter((id) => id !== storyId);
    setOpenTabIds(nextOpenTabs);

    if (activeStoryId === storyId) {
      const nextActiveId = nextOpenTabs[0] || nextStories[0]?.id || null;
      setActiveStoryId(nextActiveId);
      const nextActive = nextStories.find((s) => s.id === nextActiveId);
      setActiveChapterId(nextActive?.chapters[0]?.id || '');
    }

    await deleteStoryFromCloud(storyId);
    setStoryToDelete(null);
    showToast(`Deleted "${target.title}"`, 'info');
  };

  const handleConfirmAnnounceSuggestions = async () => {
    if (!activeStory || !user) return;
    const openList = activeStory.suggestions.filter((s) => s.status === 'open');
    const serverName = user.discordServerName || 'Discord Server';

    const customWebhook = settings.discordWebhookUrl?.trim();
    const envWebhook = import.meta.env.VITE_GARLEA_WEBHOOK_URL?.trim();
    const announceWebhook = customWebhook || envWebhook;

    if (announceWebhook) {
      await sendDiscordStoryNotification({
        webhookUrl: announceWebhook,
        action: 'broadcast',
        userName: user.displayName || 'Writer',
        discordUsername: user.discordUsername,
        userEmail: user.email,
        storyTitle: `${activeStory.title} (Suggestions Broadcast)`,
        chapterTitle: `#announcements`,
        wordCount: openList.length,
        revision: activeStory.revision,
      });
    }

    setAnnounceModalOpen(false);
    showToast(
      `Announced ${openList.length} suggestion${openList.length === 1 ? '' : 's'} to ${serverName}'s #announcements channel!`,
      'success'
    );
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

      await syncStoryToCloud(updatedStory);
      setCloudSaveStates((states) => { const next = { ...states }; delete next[updatedStory.id]; return next; });
      setDraftDirtyIds((ids) => ids.filter((id) => id !== updatedStory.id));
      const updatedVersions = await createStoryVersionSnapshot(
        updatedStory,
        user,
        `${action === 'uploaded' ? 'Published' : 'Updated'} (${activeChapter?.title || 'Story'
        })`
      );
      setVersions(updatedVersions);
      setHasUnsavedChanges(false);

      const totalWords = updatedStory.chapters.reduce(
        (acc, ch) => acc + ch.content.trim().split(/\s+/).filter(Boolean).length,
        0
      );

      // Determine webhook targets: custom webhook in settings vs VITE_GARLEA_WEBHOOK_URL in .env
      const customWebhook = settings.discordWebhookUrl?.trim();
      const envWebhook = import.meta.env.VITE_GARLEA_WEBHOOK_URL?.trim();

      const shouldNotifyCustom =
        customWebhook &&
        ((action === 'uploaded' && settings.notifyOnUpload) ||
          (action === 'edited' && settings.notifyOnEdit));

      const targetWebhooks: string[] = [];
      if (shouldNotifyCustom) {
        targetWebhooks.push(customWebhook);
      }
      if (envWebhook && !targetWebhooks.includes(envWebhook)) {
        targetWebhooks.push(envWebhook);
      }

      let webhookDelivered = false;
      let webhookError = '';

      for (const webhookUrl of targetWebhooks) {
        const res = await sendDiscordStoryNotification({
          webhookUrl,
          action,
          userName: user.displayName || 'Writer',
          discordUsername: user.discordUsername,
          userEmail: user.email,
          storyTitle: updatedStory.title,
          chapterTitle: activeChapter?.title || 'No active chapter',
          wordCount: totalWords,
          revision: updatedStory.revision,
        });
        if (res.ok) {
          webhookDelivered = true;
        } else {
          webhookError = res.error || 'Failed to send webhook';
        }
      }

      if (webhookDelivered) {
        showToast(`Published v${updatedStory.revision} & alerted Discord!`, 'success');
      } else if (webhookError && targetWebhooks.length > 0) {
        showToast(`Published v${updatedStory.revision} (Discord: ${webhookError})`, 'warning');
      } else {
        showToast(`Published revision v${updatedStory.revision}`, 'success');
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
    updateStoryInState((s) => ({ ...s, characters: [char, ...s.characters] }), true);
  };

  const handleDeleteCharacter = (id: string) => {
    updateStoryInState((s) => ({
      ...s,
      characters: s.characters.filter((c) => c.id !== id),
    }), true);
  };

  const handleAddSuggestion = (sug: StorySuggestion) => {
    updateStoryInState((s) => ({ ...s, suggestions: [sug, ...s.suggestions] }), true);
  };

  const handleToggleSuggestion = (id: string) => {
    updateStoryInState((s) => ({
      ...s,
      suggestions: s.suggestions.map((sug) =>
        sug.id === id
          ? { ...sug, status: sug.status === 'open' ? 'resolved' : 'open' }
          : sug
      ),
    }), true);
  };

  const handleDeleteSuggestion = (id: string) => {
    updateStoryInState((s) => ({
      ...s,
      suggestions: s.suggestions.filter((sug) => sug.id !== id),
    }), true);
  };

  // Open 7-Day Version History
  const handleOpenHistory = async () => {
    if (!activeStory) return;
    const list = await getStoryVersions(`${user?.discordServerId || 'local'}:${activeStory.id}`);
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
      characters: JSON.parse(JSON.stringify(version.characters || activeStory.characters)),
      suggestions: JSON.parse(JSON.stringify(version.suggestions || [])),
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

    await syncStoryToCloud(rolledStory);
    await createStoryVersionSnapshot(
      rolledStory,
      user,
      `Rolled back to ${new Date(version.timestamp).toLocaleString()}`
    );

    const customWebhook = settings.discordWebhookUrl?.trim();
    const envWebhook = import.meta.env.VITE_GARLEA_WEBHOOK_URL?.trim();
    const rollbackWebhook = customWebhook || envWebhook;

    if (rollbackWebhook) {
      await sendDiscordStoryNotification({
        webhookUrl: rollbackWebhook,
        action: 'rolled_back',
        userName: user.displayName || 'Writer',
        discordUsername: user.discordUsername,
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

  const handleUpdateStoryMetaAndColor = (storyId: string, title: string, color: StoryAccentColor) => {
    if (!user) return;
    setStories((prev) => {
      const next = prev.map((s) => s.id === storyId ? {
        ...s,
        title,
        accentColor: color,
        updatedAt: Date.now(),
        lastEditedBy: { uid: user.uid, name: user.displayName, email: user.email },
      } : s);
      saveLocalStories(next);
      return next;
    });
    setDraftDirtyIds((ids) => ids.includes(storyId) ? ids : [...ids, storyId]);
    setCloudSaveStates((states) => { const next = { ...states }; delete next[storyId]; return next; });
    setHasUnsavedChanges(true);
    showToast('Story updated!', 'success');
  };

  // Gate: Intro -> Discord SSO Single Login
  if (!user) {
    return (
      <IntroLoginScreen
        theme={settings.theme}
        onToggleTheme={() =>
          setSettings({ ...settings, theme: isDarkTheme(settings.theme) ? 'light' : 'dark' })
        }
        onDiscordSignIn={handleDiscordSignIn}
        onTestSignIn={handleTestSignIn}
        testSignInEnabled={testAuthEnabled}
        discordServerPlaceholder=""
        authError={authError}
      />
    );
  }

  const activeDiscordServer = user.discordServerName || '';
  const activeTheme = getThemeDefinition(settings.theme);

  return (
    <div
      className={`h-screen w-screen flex overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200 ${isFullscreen ? 'fixed inset-0 z-40' : ''
        }`}
    >
      {/* Left Chrome / Opera Style Story Tab Bar (Hidden in Zen Fullscreen, Drawer on Mobile) */}
      {!isFullscreen && (
        <>
          {mobileSidebarOpen && (
            <div
              className="fixed inset-0 z-30 bg-black/40 backdrop-blur-xs md:hidden animate-fade-in"
              onClick={() => setMobileSidebarOpen(false)}
            />
          )}
          <div
            className={`${
              mobileSidebarOpen
                ? 'fixed inset-y-0 left-0 z-40 flex animate-slide-in-left md:static'
                : 'hidden md:flex'
            } h-full flex-shrink-0`}
          >
            <ChromeTabSidebar
              stories={stories}
              openTabIds={openTabIds}
              activeStoryId={activeStory?.id || null}
              collapsed={sidebarCollapsed}
              onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
              onSelectTab={(id) => {
                handleSelectTab(id);
                setMobileSidebarOpen(false);
              }}
              onCloseTab={handleCloseTab}
              onCreateStory={handleCreateStory}
              onDeleteStory={handleDeleteStory}
              onUpdateStoryMetaAndColor={handleUpdateStoryMetaAndColor}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              user={user}
              onSignOut={async () => {
                await signOutCurrentUser();
                localStorage.removeItem('garlea_discord_profile_v1');
                setUser(null);
              }}
            />
          </div>
        </>
      )}

      {/* Right Main Workspace */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Unified Single-Row Top Navbar: Server Pill (Display Only) | Preview v | Raw Ink/Sheet View ... History | Theme Picker | Settings | Fullscreen | Save | Publish */}
        <header className="h-12 px-3 sm:px-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 garlea-glass flex items-center justify-between gap-2 flex-shrink-0 z-20 transition-colors duration-200">
          {/* Left: Mobile Menu | Server Pill | Divider | Preview Dropdown | Raw Ink/Sheet View */}
          <div className="flex items-center gap-2 min-w-0 flex-shrink-0">
            {!isFullscreen && (
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="p-2 rounded-xl md:hidden hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-secondary)] transition-colors"
                aria-label="Open Stories Sidebar"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}
            {/* Active Discord Server Pill (Display Only - Non-interactive) */}
            <div
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#5865F2]/10 dark:bg-[#5865F2]/20 border border-[#5865F2]/25 text-[#5865F2] dark:text-[#7983f5] text-xs font-semibold select-none whitespace-nowrap"
              title={activeDiscordServer || 'Discord Server Workspace'}
            >
              <DiscordLogo className="w-3.5 h-3.5 flex-shrink-0" />
              <span className="truncate max-w-[110px] xl:max-w-[160px]">
                {activeDiscordServer || 'Discord Server'}
              </span>
            </div>

            {/* Subtle Vertical Divider */}
            <div className="hidden sm:block h-5 w-px bg-gray-200 dark:bg-gray-700" />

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
                  <button
                    onClick={() => {
                      setSplitPlaytestOpen((prev) => !prev);
                      setCharactersOpen(false);
                      setSuggestionsOpen(false);
                      setPreviewDropdownOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2.5 transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 text-sky-500" />
                    <div>
                      <div>{splitPlaytestOpen ? 'Close Split Playtest' : 'Live Split Playtest'}</div>
                      <div className="text-[10px] font-normal text-[#5f6368] dark:text-[#9aa0a6]">Side-by-side live preview</div>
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
                  <button
                    onClick={() => {
                      setExportStudioOpen(true);
                      setPreviewDropdownOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-2.5 transition-colors"
                  >
                    <Share2 className="w-3.5 h-3.5 text-amber-500" />
                    <div>
                      <div>Export Studio</div>
                      <div className="text-[10px] font-normal text-[#5f6368] dark:text-[#9aa0a6]">.html / .md / .ink</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            {/* Toggle View: Sheet vs Raw Ink */}
            <button
              onClick={() => setViewMode(viewMode === 'sheet' ? 'raw' : 'sheet')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors border whitespace-nowrap flex-shrink-0 ${viewMode === 'raw'
                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-400'
                : 'bg-black/[0.03] dark:bg-white/[0.05] border-transparent hover:bg-black/[0.06] text-[#5f6368] dark:text-[#9aa0a6]'
                }`}
              title="Toggle between Sheet View and Raw Ink editor"
            >
              {viewMode === 'raw' ? (
                <>
                  <Eye className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Sheet View</span>
                </>
              ) : (
                <>
                  <Edit2 className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Raw Ink</span>
                </>
              )}
            </button>
          </div>

          {/* Right: Collaborators | History | Theme | Search | Sprint | Settings | Fullscreen | Save | Publish */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {activeStory && collaborators.filter((person) => person.uid !== user?.uid).length > 0 && (
              <div className="flex items-center" title="Collaborators currently in this story">
                {collaborators
                  .filter((person) => person.uid !== user?.uid)
                  .slice(0, 4)
                  .map((person) => (
                    <div
                      key={person.sessionId}
                      className="-ml-1 first:ml-0 w-7 h-7 rounded-full border-2 border-white dark:border-[#202124] bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 flex items-center justify-center text-[10px] font-bold"
                      title={`${person.name} is editing`}
                    >
                      {person.photoURL ? (
                        <img
                          src={person.photoURL}
                          alt=""
                          className="w-full h-full rounded-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        person.name.charAt(0).toUpperCase()
                      )}
                    </div>
                  ))}
              </div>
            )}

            {/* Unified Compact Utility Toolbar Pill */}
            <div className="flex items-center gap-0.5 px-1.5 py-1 rounded-full bg-black/[0.03] dark:bg-white/[0.04] border border-[var(--border-subtle)]">
              {/* Command Palette (Ctrl+K) */}
              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-secondary)] transition-colors"
                title="Command Palette (Ctrl+K)"
                aria-label="Open Command Palette"
              >
                <Search className="w-3.5 h-3.5 text-amber-500" />
              </button>

              {/* 7-Day Version History */}
              <button
                onClick={handleOpenHistory}
                className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-secondary)] transition-colors"
                title="7-Day Version History & Rollback"
                aria-label="Version History"
              >
                <History className="w-3.5 h-3.5 text-violet-500" />
              </button>

              {/* Compact Theme Picker Swatch */}
              <div ref={themeDropdownRef} className="relative">
                <button
                  type="button"
                  onClick={() => setThemeDropdownOpen(!themeDropdownOpen)}
                  className="inline-flex items-center gap-1 px-1.5 py-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  title={`Theme: ${activeTheme.name}`}
                  aria-label={`Theme: ${activeTheme.name}`}
                >
                  <Palette className="w-3.5 h-3.5 text-amber-500" />
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/15 dark:border-white/20"
                    style={{ backgroundColor: activeTheme.swatches.surface }}
                  />
                </button>

              {themeDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-64 p-2 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-keep-hover z-50 animate-scale-in">
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Studio Themes
                  </div>
                  <div className="mt-1 space-y-1 max-h-80 overflow-y-auto">
                    {THEMES.map((themeItem) => {
                      const selected = activeTheme.id === themeItem.id;
                      return (
                        <button
                          key={themeItem.id}
                          type="button"
                          onClick={() => {
                            setSettings({ ...settings, theme: themeItem.id });
                            setThemeDropdownOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                            selected
                              ? 'bg-amber-500/15 ring-1 ring-amber-500/40'
                              : 'hover:bg-black/5 dark:hover:bg-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex items-center -space-x-1 flex-shrink-0">
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20"
                                style={{ backgroundColor: themeItem.swatches.canvas }}
                              />
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20"
                                style={{ backgroundColor: themeItem.swatches.surface }}
                              />
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20"
                                style={{ backgroundColor: themeItem.swatches.accent }}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">{themeItem.name}</div>
                              <div className="text-[10px] text-[var(--text-secondary)] truncate">
                                {themeItem.tagline}
                              </div>
                            </div>
                          </div>
                          {selected && <Check className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Ambient Soundscape & Writing Sprint Timer */}
            {activeStory && (
              <AmbientSprintWidget
                currentWordCount={activeStory.chapters.reduce(
                  (acc, ch) => acc + ch.content.trim().split(/\s+/).filter(Boolean).length,
                  0
                )}
                onSprintComplete={() =>
                  showToast('Writing sprint complete! Great session.', 'success')
                }
              />
            )}

            {/* Studio Settings */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-secondary)] transition-colors"
              title="Studio Settings (Themes, Fonts, Integrations)"
              aria-label="Studio Settings"
            >
              <Sliders className="w-3.5 h-3.5" />
            </button>

            {/* Fullscreen Toggle */}
            <button
              onClick={toggleFullscreen}
              className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#5f6368] dark:text-[#9aa0a6] transition-colors"
              title={isFullscreen ? 'Exit Fullscreen' : 'Zen Fullscreen'}
              aria-label="Toggle Fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
            </div>

            {/* Primary Save & Publish Actions */}
            {activeStory && (
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={activeIsSaving}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--border-subtle)] hover:border-violet-400 text-xs font-semibold disabled:opacity-50 whitespace-nowrap transition-colors"
                title={
                  activeIsSaving
                    ? 'Saving...'
                    : activeSaveFailed
                    ? 'Cloud save failed — click to retry'
                    : activeDraftDirty
                    ? 'Draft on this device — click to save to cloud'
                    : `Saved "${activeStory.title}"`
                }
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    activeIsSaving
                      ? 'bg-amber-400 animate-pulse'
                      : activeSaveFailed
                      ? 'bg-rose-500'
                      : activeDraftDirty
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                />
                <Save className="w-3 h-3" />
                <span>Save</span>
              </button>
            )}
            {activeStory && (
              <button
                onClick={() => setPublishModalOpen(true)}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold shadow-sm transition-all duration-150 disabled:opacity-60 whitespace-nowrap"
                title="Publish story revisions to cloud & Discord"
              >
                <Send className="w-3 h-3" />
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
                  hasUnsavedChanges={activeDraftDirty}
                  viewMode={viewMode}
                  charactersOpen={charactersOpen}
                  onToggleFullscreen={toggleFullscreen}
                  onUpdateStoryMeta={(title, synopsis) =>
                    updateStoryInState((s) => ({ ...s, title, synopsis }))
                  }
                  onUpdateChapterContent={(content) => {
                    updateChapterContentById(activeChapter.id, content);
                  }}
                  onUndo={handleUndo}
                  onRedo={handleRedo}
                  canUndo={canUndo}
                  canRedo={canRedo}
                  chapters={activeStory.chapters}
                  onSelectChapter={(chapterId) => setActiveChapterId(chapterId)}
                  onUpdateChapterById={(chapterId, content) =>
                    updateChapterContentById(chapterId, content)
                  }
                  findOpen={findOpen}
                  onOpenFind={() => setFindOpen(true)}
                  onCloseFind={() => setFindOpen(false)}
                  highlightedLineIdx={highlightedLineIdx}
                  onCursorChange={(offset, lineIdx) => {
                    presenceCursorRef.current = offset;
                    if (typeof lineIdx === 'number') {
                      presenceLineIdxRef.current = lineIdx;
                    }
                    syncPresence(true);
                  }}
                  onPointerChange={(x, y, visible = true) => {
                    presencePointerRef.current = { x, y, visible };
                    syncPresence(false);
                  }}
                  onEditingChange={(editing) => {
                    presenceEditingRef.current = editing;
                    syncPresence(true);
                  }}
                  collaborators={collaborators}
                  currentUserId={user.uid}
                  onOpenCharacters={() => {
                    setCharactersOpen(true);
                    setSuggestionsOpen(false);
                  }}
                  onOpenSuggestions={(quote, lineIdx, startIndex, endIndex) => {
                    if (quote) {
                      setActiveSuggestionQuote(quote);
                    }
                    setActiveSuggestionLineIdx(lineIdx);
                    setActiveSuggestionRange(Number.isInteger(startIndex) && Number.isInteger(endIndex) ? { start: startIndex!, end: endIndex! } : null);
                    setSuggestionsOpen(true);
                    setCharactersOpen(false);
                  }}
                  onFocusSuggestion={(id) => {
                    setFocusedSuggestionId(id);
                    setSuggestionsOpen(true);
                    setCharactersOpen(false);
                  }}
                  onToast={showToast}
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

            {/* Right Side Split Playtest & Slide-Over Drawers */}
            <SplitPlaytestPane
              isOpen={splitPlaytestOpen}
              onClose={() => setSplitPlaytestOpen(false)}
              chapter={activeChapter}
            />

            <CharactersDrawer
              isOpen={charactersOpen}
              isAnyDrawerOpen={charactersOpen || suggestionsOpen}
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
              isAnyDrawerOpen={charactersOpen || suggestionsOpen}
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
              initialLineIdx={activeSuggestionLineIdx}
              initialStartIndex={activeSuggestionRange?.start}
              initialEndIndex={activeSuggestionRange?.end}
              onClearInitialQuote={() => {
                setActiveSuggestionQuote('');
                setActiveSuggestionLineIdx(undefined);
                setActiveSuggestionRange(null);
              }}
              onAddSuggestion={handleAddSuggestion}
              onToggleStatus={handleToggleSuggestion}
              onDeleteSuggestion={handleDeleteSuggestion}
              focusedId={focusedSuggestionId}
              onAnnounceSuggestions={() => setAnnounceModalOpen(true)}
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
        currentChapters={activeStory?.chapters || []}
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
          onJumpToKnot={handleJumpToKnot}
        />
      )}

      {activeStory && (
        <ExportStudioModal
          isOpen={exportStudioOpen}
          onClose={() => setExportStudioOpen(false)}
          story={activeStory}
          onToast={showToast}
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

      <CommandPaletteModal
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        stories={stories}
        activeStory={activeStory}
        activeChapterId={activeChapter?.id || ''}
        currentTheme={settings.theme}
        onSelectStory={(storyId) => handleSelectTab(storyId)}
        onSelectChapter={(chapterId) => setActiveChapterId(chapterId)}
        onJumpToKnot={handleJumpToKnot}
        onNewStory={() => handleCreateStory()}
        onNewChapter={() => {
          if (!activeStory) return;
          const now = Date.now();
          const newChap: Chapter = {
            id: `chap_${now}`,
            title: `Chapter ${activeStory.chapters.length + 1}`,
            order: activeStory.chapters.length,
            updatedAt: now,
            updatedBy: user.displayName || 'Writer',
            content: '=== new_scene ===\nWrite your new chapter here...\n-> END',
          };
          updateStoryInState((s) => ({
            ...s,
            chapters: [...s.chapters, newChap],
          }));
          setActiveChapterId(newChap.id);
        }}
        onSaveAndSync={() => handleSaveAndSync('edited')}
        onOpenFindReplace={() => setFindOpen(true)}
        onOpenPlaytest={() => setPlaytestOpen(true)}
        onOpenFlowchart={() => setFlowchartOpen(true)}
        onOpenHistory={() => setHistoryOpen(true)}
        onOpenCharacters={() => setCharactersOpen(true)}
        onOpenSuggestions={() => setSuggestionsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onToggleFullscreen={toggleFullscreen}
        onSelectTheme={(theme) => setSettings({ ...settings, theme })}
      />

      <ShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      {/* Confirmation Modal: Publish Story */}
      {activeStory && (
        <ConfirmationModal
          isOpen={publishModalOpen}
          onClose={() => setPublishModalOpen(false)}
          onConfirm={async () => {
            setPublishModalOpen(false);
            const action =
              activeStory.revision === 1 && activeDraftDirty ? 'uploaded' : 'edited';
            await handleSaveAndSync(action);
          }}
          variant="publish"
          title="Publish Story Revisions"
          confirmLabel="Confirm & Publish"
          loading={isSaving}
          description={
            <div className="space-y-3">
              <p className="text-sm font-semibold text-[#202124] dark:text-[#e8eaed]">
                Are you ready to publish your story updates?
              </p>
              <div className="p-3.5 rounded-2xl bg-[#f8f9fa] dark:bg-[#17181b] border border-gray-200 dark:border-gray-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#5f6368] dark:text-[#9aa0a6]">Story Title:</span>
                  <span className="font-bold text-[#202124] dark:text-[#e8eaed] truncate max-w-[200px]">
                    {activeStory.title || 'Untitled Story'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#5f6368] dark:text-[#9aa0a6]">Chapters to Publish:</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">
                    {activeStory.chapters.length}{' '}
                    {activeStory.chapters.length === 1 ? 'chapter' : 'chapters'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#5f6368] dark:text-[#9aa0a6]">Total Word Count:</span>
                  <span className="font-mono text-[#202124] dark:text-[#e8eaed]">
                    {activeStory.chapters.reduce(
                      (acc, ch) => acc + ch.content.trim().split(/\s+/).filter(Boolean).length,
                      0
                    )}{' '}
                    words
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#5f6368] dark:text-[#9aa0a6]">Revision:</span>
                  <span className="font-mono text-[#202124] dark:text-[#e8eaed]">
                    v{activeStory.revision + 1}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                This will save revisions to the cloud and notify collaborators on Discord with chapter & word count details.
              </p>
            </div>
          }
        />
      )}

      {/* Confirmation Modal: Announce Suggestions */}
      {activeStory && (
        <ConfirmationModal
          isOpen={announceModalOpen}
          onClose={() => setAnnounceModalOpen(false)}
          onConfirm={handleConfirmAnnounceSuggestions}
          variant="announce"
          title="Announce Suggestions"
          confirmLabel="Confirm & Announce"
          description={
            <div className="space-y-3">
              <p className="text-sm font-semibold text-[#202124] dark:text-[#e8eaed]">
                Broadcast suggestions to collaborators?
              </p>
              <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-xs text-[#202124] dark:text-[#e8eaed] space-y-1.5">
                <p>
                  This will be announced in{' '}
                  <span className="font-bold text-[#5865F2]">
                    {user?.discordServerName || 'Discord Server'}
                  </span>
                  's{' '}
                  <span className="font-bold font-mono text-emerald-600 dark:text-emerald-400">
                    #announcements
                  </span>{' '}
                  channel.
                </p>
                <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                  Total open suggestions:{' '}
                  <span className="font-bold text-sky-600 dark:text-sky-400">
                    {activeStory.suggestions.filter((s) => s.status === 'open').length} open
                  </span>
                </p>
              </div>
              <p className="text-[11px] text-[#5f6368] dark:text-[#9aa0a6]">
                Collaborators will receive an announcement digest summarizing active suggestion threads and target chapters.
              </p>
            </div>
          }
        />
      )}

      {/* Confirmation Modal: Delete Story */}
      <ConfirmationModal
        isOpen={Boolean(storyToDelete)}
        onClose={() => setStoryToDelete(null)}
        onConfirm={() => storyToDelete && confirmDeleteStory(storyToDelete)}
        variant="danger"
        title="Delete Story"
        confirmLabel="Permanently Delete"
        description={
          <div className="space-y-3">
            <p className="text-sm font-semibold text-[#202124] dark:text-[#e8eaed]">
              Permanently delete &ldquo;{storyToDelete?.title}&rdquo;?
            </p>
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs space-y-1">
              <p>
                This will delete all {storyToDelete?.chapters.length || 0} chapters, version snapshots, and cast profiles.
              </p>
              <p className="font-semibold">This action cannot be undone.</p>
            </div>
          </div>
        }
      />

      {/* React Stacked Toast Notification Container */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm pointer-events-none"
        >
          {toasts.map((toastItem) => (
            <div
              key={toastItem.id}
              role="status"
              className="pointer-events-auto px-4 py-3 rounded-2xl bg-white/95 dark:bg-[#202124]/95 garlea-glass border border-gray-200/90 dark:border-gray-700/80 shadow-2xl flex items-center gap-3 animate-slide-in-up select-none"
            >
              {toastItem.type === 'success' && (
                <div className="p-1.5 rounded-xl bg-emerald-500/15 text-emerald-500 flex-shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              )}
              {toastItem.type === 'error' && (
                <div className="p-1.5 rounded-xl bg-rose-500/15 text-rose-500 flex-shrink-0">
                  <AlertCircle className="w-4 h-4" />
                </div>
              )}
              {toastItem.type === 'warning' && (
                <div className="p-1.5 rounded-xl bg-amber-500/15 text-amber-500 flex-shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              )}
              {toastItem.type === 'info' && (
                <div className="p-1.5 rounded-xl bg-sky-500/15 text-sky-500 flex-shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
              )}
              <span className="text-xs font-semibold text-[#202124] dark:text-[#e8eaed] leading-snug">
                {toastItem.message}
              </span>
              <button
                type="button"
                onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toastItem.id))}
                className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors ml-auto flex-shrink-0"
                title="Dismiss"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
