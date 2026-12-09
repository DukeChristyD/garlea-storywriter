import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
  ListTree,
  Users,
  MessageSquarePlus,
  Loader2,
} from 'lucide-react';
import { THEMES, getThemeDefinition, isDarkTheme } from './constants/themes';
import {
  AppSettings,
  Chapter,
  CharacterProfile,
  CommentReply,
  Story,
  StoryAccentColor,
  StorySuggestion,
  StoryVersion,
  UserProfile,
} from './types/story';
import {
  getFirebaseInstances,
  initFirebase,
  signInAnonymouslyWithFirebase,
  signOutCurrentUser,
  subscribeToAuth,
} from './services/firebase';
import {
  DELETE,
  SaveStatus,
  StoryPatch,
  appendToArray,
  deleteStoryFromCloud,
  enqueueStoryPatch,
  flushAllStories,
  flushStory,
  loadLocalStories,
  loadSettings,
  paths,
  saveLocalStories,
  saveSettings,
  subscribeToCloudStories,
  subscribeToSaveErrors,
  subscribeToSaveStatus,
  syncStoryToCloud,
} from './services/storageService';
import { completeDiscordSignIn, beginDiscordSignIn, sendDiscordStoryNotification } from './services/discordService';
import {
  createStoryVersionSnapshot,
  deleteStoryVersions,
  getStoryVersions,
} from './services/versionService';
import {
  ChapterCollaboration,
  CollaboratorPresence,
  PresenceHandle,
  PresenceState,
  collaboratorColor,
  createPresenceSessionId,
  deleteChapterCollaboration,
  replaceChapterContentRemotely,
  startPresence,
  subscribeToCollaboratorPresence,
} from './services/collaborationService';
import {
  ChapterSceneBlock,
  appendScene,
  parseChapterScenes,
  removeSceneFromText,
  renameSceneInText,
  reorderScenesInText,
  uniqueSceneName,
} from './utils/formattingAndScenes';
import { IntroLoginScreen, DiscordLogo } from './components/IntroLoginScreen';
import { ChromeTabSidebar } from './components/ChromeTabSidebar';
import { ChapterList } from './components/ChapterList';
import { EditorCommentRange, StoryEditor } from './components/StoryEditor';
import { CharactersDrawer } from './components/CharactersDrawer';
import { CommentDraft, SuggestionsDrawer } from './components/SuggestionsDrawer';
import { ScenesDrawer } from './components/ScenesDrawer';
import { DrawerEdgeTabs } from './components/DrawerShell';
import { VersionHistoryModal } from './components/VersionHistoryModal';
import { InkPlaytestModal } from './components/InkPlaytestModal';
import { FlowchartExportModal } from './components/FlowchartExportModal';
import { SettingsModal } from './components/SettingsModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { ShortcutsModal } from './components/ShortcutsModal';
import { AmbientSprintWidget } from './components/AmbientSprintWidget';
import { SplitPlaytestPane } from './components/SplitPlaytestPane';
import { ExportStudioModal } from './components/ExportStudioModal';
import { ConfirmationModal } from './components/ConfirmationModal';

type RightDrawer = 'scenes' | 'characters' | 'comments' | null;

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
  const [rightDrawer, setRightDrawer] = useState<RightDrawer>(null);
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
  const [isolatedSceneId, setIsolatedSceneId] = useState<string | null>(null);
  const [cursorLineIdx, setCursorLineIdx] = useState<number | null>(null);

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

  // Comments
  const [commentDraft, setCommentDraft] = useState<CommentDraft | null>(null);
  const [focusedSuggestionId, setFocusedSuggestionId] = useState<string | null>(null);

  const [versions, setVersions] = useState<StoryVersion[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatuses, setSaveStatuses] = useState<Record<string, SaveStatus>>({});
  const [contentDirtyIds, setContentDirtyIds] = useState<string[]>([]);
  const [collaborators, setCollaborators] = useState<CollaboratorPresence[]>([]);
  const [collabReadyTick, setCollabReadyTick] = useState(0);
  const collaborationRef = useRef<ChapterCollaboration | null>(null);
  const presenceSessionRef = useRef(createPresenceSessionId());
  const presenceHandleRef = useRef<PresenceHandle | null>(null);
  const presencePatchRef = useRef<Partial<PresenceState>>({});
  const presenceTimerRef = useRef<number | null>(null);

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

  const [historyTick, setHistoryTick] = useState(0);

  const activeStoryRef = useRef<Story | null>(null);
  const activeChapterIdRef = useRef<string>('');
  const storiesRef = useRef<Story[]>([]);
  storiesRef.current = stories;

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
    let cancelled = false;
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
      if (cancelled) return;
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
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Load stories once logged in: local cache paints instantly, then one Firestore
  // listener keeps every story live. Local unflushed edits are overlaid by the storage
  // layer; the open chapter's text always comes from the live Yjs document.
  useEffect(() => {
    if (!user) return;
    const initial = loadLocalStories();
    setStories(initial);
    setOpenTabIds(initial.map((s) => s.id));
    setActiveStoryId(initial[0]?.id || null);
    setActiveChapterId(initial[0]?.chapters[0]?.id || '');

    const unsubCloud = subscribeToCloudStories(
      (cloudStories, meta) => {
        if (!activeStoryRef.current && cloudStories.length > 0) {
          const first = cloudStories[0];
          setActiveStoryId(first.id);
          setActiveChapterId(first.chapters[0]?.id || '');
        }
        setOpenTabIds((tabs) => {
          const known = new Set(cloudStories.map((s) => s.id));
          const kept = meta.fromCache ? tabs : tabs.filter((id) => known.has(id));
          return kept.length ? kept : cloudStories.map((s) => s.id);
        });
        setStories((prev) => {
          const collab = collaborationRef.current;
          const activeId = activeStoryRef.current?.id;
          const chapterId = activeChapterIdRef.current;
          const merged = cloudStories.map((remote) => {
            if (remote.id !== activeId || !collab?.isReady) return remote;
            const liveText = collab.getText();
            return {
              ...remote,
              chapters: remote.chapters.map((c) => (c.id === chapterId ? { ...c, content: liveText } : c)),
            };
          });
          // While only the offline cache has answered, keep local-only stories visible.
          const result = meta.fromCache
            ? [...merged, ...prev.filter((p) => !merged.some((m) => m.id === p.id))]
            : merged;
          saveLocalStories(result);
          return result;
        });
      },
      (error) => showToast(`Live sync paused: ${error.message}`, 'warning')
    );
    const unsubStatus = subscribeToSaveStatus(setSaveStatuses);
    const unsubErrors = subscribeToSaveErrors((_storyId, error) => {
      showToast(`Couldn't save to the cloud yet — your changes are kept and will retry. (${error instanceof Error ? error.message : 'network error'})`, 'warning');
    });
    return () => {
      unsubCloud();
      unsubStatus();
      unsubErrors();
    };
  }, [user, showToast]);

  const activeStory = stories.find((s) => s.id === activeStoryId) || stories[0] || null;
  activeStoryRef.current = activeStory;

  const activeChapter =
    activeStory?.chapters.find((c) => c.id === activeChapterId) ||
    activeStory?.chapters[0] ||
    null;
  activeChapterIdRef.current = activeChapter?.id || '';

  const activeSaveStatus: SaveStatus = activeStory
    ? contentDirtyIds.includes(activeStory.id) && saveStatuses[activeStory.id] !== 'error'
      ? saveStatuses[activeStory.id] === 'saving' ? 'saving' : 'pending'
      : saveStatuses[activeStory.id] || 'saved'
    : 'saved';

  const editorStamp = useCallback(
    () => ({ uid: user?.uid || '', name: user?.displayName || 'Writer', email: user?.email || '' }),
    [user]
  );

  /* ------------------------------------------------------------------------ */
  /* Chapter text autosave (Yjs → Firestore plain-text copy)                   */
  /* ------------------------------------------------------------------------ */
  // Live text sync goes through the Realtime Database. Firestore keeps a durable
  // plain-text copy for exports, history and the story list, written at most once
  // per autosave interval while someone is typing (not per keystroke).
  const contentSaveTimerRef = useRef<number | null>(null);
  const dirtyContentRef = useRef<{ storyId: string; chapterId: string } | null>(null);

  const flushContentAutosave = useCallback((contentOverride?: string) => {
    if (contentSaveTimerRef.current !== null) window.clearTimeout(contentSaveTimerRef.current);
    contentSaveTimerRef.current = null;
    const dirty = dirtyContentRef.current;
    if (!dirty) return;
    dirtyContentRef.current = null;
    const collab = collaborationRef.current;
    const content =
      contentOverride ??
      (collab?.isReady && activeChapterIdRef.current === dirty.chapterId
        ? collab.getText()
        : storiesRef.current.find((s) => s.id === dirty.storyId)?.chapters.find((c) => c.id === dirty.chapterId)?.content);
    setContentDirtyIds((ids) => ids.filter((id) => id !== dirty.storyId));
    if (content === undefined) return;
    const now = Date.now();
    enqueueStoryPatch(
      dirty.storyId,
      {
        [paths.chapterField(dirty.chapterId, 'content')]: content,
        [paths.chapterField(dirty.chapterId, 'updatedAt')]: now,
        [paths.chapterField(dirty.chapterId, 'updatedBy')]: user?.displayName || 'Writer',
        updatedAt: now,
        lastEditedBy: editorStamp(),
      },
      { immediate: true }
    );
  }, [user, editorStamp]);

  const scheduleContentAutosave = useCallback((storyId: string, chapterId: string) => {
    const dirty = dirtyContentRef.current;
    if (dirty && (dirty.storyId !== storyId || dirty.chapterId !== chapterId)) flushContentAutosave();
    dirtyContentRef.current = { storyId, chapterId };
    setContentDirtyIds((ids) => (ids.includes(storyId) ? ids : [...ids, storyId]));
    if (contentSaveTimerRef.current === null) {
      const seconds = Math.max(10, settings.autoSaveSeconds || 30);
      contentSaveTimerRef.current = window.setTimeout(() => flushContentAutosave(), seconds * 1000);
    }
  }, [flushContentAutosave, settings.autoSaveSeconds]);

  useEffect(() => {
    const flush = () => flushContentAutosave();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [flushContentAutosave]);

  /* ------------------------------------------------------------------------ */
  /* Live chapter document                                                     */
  /* ------------------------------------------------------------------------ */
  useEffect(() => {
    if (!user || !activeStory || !activeChapter) return;
    const storyId = activeStory.id;
    const chapterId = activeChapter.id;

    const collaboration = new ChapterCollaboration({
      storyId,
      chapterId,
      sessionId: presenceSessionRef.current,
      initialContent: activeChapter.content,
      onContentChange: (content, local) => {
        setStories((previous) => {
          let changed = false;
          const next = previous.map((story) => {
            if (story.id !== storyId) return story;
            const nextChapters = story.chapters.map((chapter) => {
              if (chapter.id !== chapterId || chapter.content === content) return chapter;
              changed = true;
              return local
                ? { ...chapter, content, updatedAt: Date.now(), updatedBy: user.displayName || 'Writer' }
                : { ...chapter, content };
            });
            return changed ? { ...story, chapters: nextChapters } : story;
          });
          if (changed) saveLocalStories(next);
          return changed ? next : previous;
        });
        if (local) scheduleContentAutosave(storyId, chapterId);
        setHistoryTick((t) => t + 1);
      },
      onReady: () => setCollabReadyTick((t) => t + 1),
    });
    collaborationRef.current = collaboration;

    return () => {
      if (dirtyContentRef.current?.chapterId === chapterId && collaboration.isReady) {
        flushContentAutosave(collaboration.getText());
      }
      collaboration.destroy();
      if (collaborationRef.current === collaboration) collaborationRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, activeStory?.id, activeChapter?.id]);

  /* ------------------------------------------------------------------------ */
  /* Presence (one registration per story; small throttled partial updates)    */
  /* ------------------------------------------------------------------------ */
  useEffect(() => {
    if (!user || !activeStory) {
      setCollaborators([]);
      return;
    }
    const storyId = activeStory.id;
    const handle = startPresence(storyId, user, presenceSessionRef.current, {
      chapterId: activeChapterIdRef.current,
      cursorOffset: 0,
      pointerX: 0,
      pointerY: 0,
      isEditing: false,
      activeLineIdx: 0,
      pointerVisible: false,
    });
    presenceHandleRef.current = handle;
    const unsubscribe = subscribeToCollaboratorPresence(storyId, setCollaborators, (error) =>
      console.error('Collaborator presence sync failed:', error)
    );
    const heartbeat = window.setInterval(() => handle.update({}), 25_000);
    return () => {
      window.clearInterval(heartbeat);
      if (presenceTimerRef.current !== null) window.clearTimeout(presenceTimerRef.current);
      presenceTimerRef.current = null;
      presencePatchRef.current = {};
      unsubscribe();
      handle.stop();
      if (presenceHandleRef.current === handle) presenceHandleRef.current = null;
      setCollaborators([]);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, activeStory?.id]);

  const sendPresence = useCallback((patch: Partial<PresenceState>, delayMs = 120) => {
    Object.assign(presencePatchRef.current, patch);
    if (presenceTimerRef.current !== null) return;
    presenceTimerRef.current = window.setTimeout(() => {
      presenceTimerRef.current = null;
      const pending = presencePatchRef.current;
      presencePatchRef.current = {};
      presenceHandleRef.current?.update(pending);
    }, delayMs);
  }, []);

  useEffect(() => {
    if (activeChapter?.id) sendPresence({ chapterId: activeChapter.id, cursorOffset: 0, activeLineIdx: 0 }, 0);
    setIsolatedSceneId(null);
    setCursorLineIdx(null);
  }, [activeChapter?.id, sendPresence]);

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

  /* ------------------------------------------------------------------------ */
  /* Story mutations → local state + coalesced field patch                    */
  /* ------------------------------------------------------------------------ */
  const mutateStory = useCallback(
    (storyId: string, updater: (s: Story) => Story, patch: StoryPatch, options?: { immediate?: boolean }) => {
      if (!user) return;
      const now = Date.now();
      const lastEditedBy = editorStamp();
      setStories((prev) => {
        const next = prev.map((s) => (s.id === storyId ? { ...updater(s), updatedAt: now, lastEditedBy } : s));
        saveLocalStories(next);
        return next;
      });
      enqueueStoryPatch(storyId, { ...patch, updatedAt: now, lastEditedBy }, options);
    },
    [user, editorStamp]
  );

  const updateChapterContentById = useCallback(
    (chapterId: string, content: string) => {
      const story = activeStoryRef.current;
      if (!story || !user) return;
      if (chapterId === activeChapterIdRef.current && collaborationRef.current) {
        collaborationRef.current.setText(content);
        setHistoryTick((t) => t + 1);
        return;
      }
      // A chapter that isn't open: write the Firestore copy and push the change
      // through its shared Yjs document so open editors (and the next open) see it.
      const previous = story.chapters.find((c) => c.id === chapterId);
      if (!previous || previous.content === content) return;
      const now = Date.now();
      mutateStory(
        story.id,
        (s) => ({ ...s, chapters: s.chapters.map((c) => (c.id === chapterId ? { ...c, content, updatedAt: now, updatedBy: user.displayName } : c)) }),
        {
          [paths.chapterField(chapterId, 'content')]: content,
          [paths.chapterField(chapterId, 'updatedAt')]: now,
          [paths.chapterField(chapterId, 'updatedBy')]: user.displayName,
        }
      );
      void replaceChapterContentRemotely(story.id, chapterId, presenceSessionRef.current, previous.content, content);
    },
    [user, mutateStory]
  );

  const handleUndo = useCallback(() => {
    if (collaborationRef.current?.undo()) setHistoryTick((t) => t + 1);
  }, []);

  const handleRedo = useCallback(() => {
    if (collaborationRef.current?.redo()) setHistoryTick((t) => t + 1);
  }, []);

  const canUndo = Boolean(collaborationRef.current?.canUndo());
  const canRedo = Boolean(collaborationRef.current?.canRedo());
  void historyTick;

  /** Stable helpers the editor uses to pin its caret paragraph to the shared document. */
  const anchorApi = useMemo(
    () => ({
      encode: (index: number) => collaborationRef.current?.encodeAnchor(index) ?? null,
      resolve: (encoded: string) => collaborationRef.current?.resolveAnchor(encoded) ?? null,
    }),
    []
  );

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

  const flashLine = useCallback((lineIdx: number) => {
    setHighlightedLineIdx(lineIdx);
    window.setTimeout(() => setHighlightedLineIdx((curr) => (curr === lineIdx ? null : curr)), 2200);
  }, []);

  /* ------------------------------------------------------------------------ */
  /* Comments: anchors resolve through Yjs, falling back to the quoted text    */
  /* ------------------------------------------------------------------------ */
  const { commentRanges, detachedCommentIds } = useMemo(() => {
    const ranges: EditorCommentRange[] = [];
    const detached = new Set<string>();
    if (!activeStory || !activeChapter) return { commentRanges: ranges, detachedCommentIds: detached };
    const content = activeChapter.content;
    const collab = collaborationRef.current;
    for (const sug of activeStory.suggestions) {
      if (sug.chapterId !== activeChapter.id || !sug.selectedText) continue;
      let start: number | null = null;
      let end: number | null = null;
      if (collab?.isReady && sug.anchorStart && sug.anchorEnd) {
        start = collab.resolveAnchor(sug.anchorStart);
        end = collab.resolveAnchor(sug.anchorEnd);
        if (start !== null && end !== null && end <= start) {
          detached.add(sug.id);
          continue;
        }
      }
      if (start === null || end === null) {
        const quote = sug.selectedText;
        const hint = sug.startIndex ?? 0;
        if (Number.isInteger(sug.startIndex) && Number.isInteger(sug.endIndex) && content.slice(sug.startIndex!, sug.endIndex!) === quote) {
          start = sug.startIndex!;
          end = sug.endIndex!;
        } else {
          let best = -1;
          for (let at = content.indexOf(quote); at !== -1; at = content.indexOf(quote, at + 1)) {
            if (best === -1 || Math.abs(at - hint) < Math.abs(best - hint)) best = at;
          }
          if (best === -1) {
            detached.add(sug.id);
            continue;
          }
          start = best;
          end = best + quote.length;
        }
      }
      if (sug.status === 'open') ranges.push({ id: sug.id, start, end });
    }
    return { commentRanges: ranges, detachedCommentIds: detached };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStory?.suggestions, activeChapter?.id, activeChapter?.content, collabReadyTick]);

  const openDrawer = useCallback((drawer: RightDrawer) => {
    setRightDrawer(drawer);
    if (drawer) setSplitPlaytestOpen(false);
  }, []);

  // Keyboard shortcuts: Alt+Tab/Enter Fullscreen, Ctrl+S Save, Ctrl+K Command Palette, Ctrl+F Find, Ctrl+Z/Shift+Z Undo/Redo, ? Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;
      // The chapter text inputs (paragraph block / raw editor) use the shared Yjs undo history.
      const inEditor = Boolean(target?.closest?.('[data-doc-input]'));

      if (e.altKey && (e.key === 'Tab' || e.key === 'Enter')) {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (activeStoryRef.current) void handleSaveDraft();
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
      if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        openDrawer('comments');
        return;
      }
      // Undo/redo the shared document only from the editor (or nowhere focused), so
      // inputs like the comment box keep their native undo.
      const canHandleHistory = inEditor || !isTyping;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (canHandleHistory && !commandPaletteOpen && !settingsOpen && !historyOpen && !flowchartOpen && !playtestOpen) {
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
        if (canHandleHistory && !commandPaletteOpen && !settingsOpen && !historyOpen && !flowchartOpen && !playtestOpen) {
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

  /** Current story with the open chapter's live text (for publish / versions). */
  const getLiveStory = (story: Story): Story => {
    const collab = collaborationRef.current;
    if (!collab?.isReady || story.id !== activeStoryRef.current?.id) return story;
    const liveText = collab.getText();
    return {
      ...story,
      chapters: story.chapters.map((c) => (c.id === activeChapterIdRef.current ? { ...c, content: liveText } : c)),
    };
  };

  const handleSaveDraft = async () => {
    if (!activeStory || !user) return;
    flushContentAutosave();
    try {
      await flushStory(activeStory.id);
      showToast(`“${activeStory.title}” is saved. Nothing was published.`);
    } catch (error) {
      showToast(`Saved on this device; cloud save will retry. (${error instanceof Error ? error.message : 'network error'})`, 'warning');
    }
  };

  const handleCreateStory = async (title?: string, color?: StoryAccentColor) => {
    if (!user) return;
    const now = Date.now();
    const newChapId = `chap_${now.toString(36)}`;
    const newStory: Story = {
      id: `story_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      title: title?.trim() || 'Untitled Story',
      synopsis: '',
      accentColor: color || 'default',
      createdAt: now,
      createdBy: { uid: user.uid, name: user.displayName, email: user.email },
      updatedAt: now,
      lastEditedBy: { uid: user.uid, name: user.displayName, email: user.email },
      revision: 1,
      notes: '',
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

    setStories((prev) => {
      const next = [newStory, ...prev];
      saveLocalStories(next);
      return next;
    });
    setOpenTabIds((prev) => [newStory.id, ...prev]);
    setActiveStoryId(newStory.id);
    setActiveChapterId(newChapId);

    try {
      await syncStoryToCloud(newStory);
    } catch (error) {
      showToast(`Story created on this device; cloud save failed (${error instanceof Error ? error.message : 'network error'}).`, 'warning');
      return;
    }

    if (settings.discordWebhookUrl && settings.notifyOnUpload) {
      void sendDiscordStoryNotification({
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
    showToast('New story created and shared with your workspace!');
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
    setStoryToDelete(null);

    try {
      await deleteStoryFromCloud(storyId);
      void deleteChapterCollaboration(storyId);
      void deleteStoryVersions(user?.discordServerId, storyId);
      showToast(`Deleted "${target.title}"`, 'info');
    } catch (error) {
      showToast(`Could not delete from the cloud: ${error instanceof Error ? error.message : 'network error'}`, 'error');
    }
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
    setCommentDraft(null);
    setFocusedSuggestionId(null);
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
      flushContentAutosave();
      const liveStory = getLiveStory(activeStory);
      const nextRevision = activeStory.revision + 1;
      mutateStory(activeStory.id, (s) => ({ ...s, revision: nextRevision }), { revision: nextRevision }, { immediate: true });
      await flushStory(activeStory.id);
      const updatedStory: Story = { ...liveStory, revision: nextRevision, updatedAt: Date.now(), lastEditedBy: editorStamp() };

      const updatedVersions = await createStoryVersionSnapshot(
        updatedStory,
        user,
        `${action === 'uploaded' ? 'Published' : 'Updated'} (${activeChapter?.title || 'Story'})`
      );
      setVersions(updatedVersions);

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
    } catch (error) {
      showToast(`Publish failed: ${error instanceof Error ? error.message : 'network error'}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Chapter actions
  const addChapter = (content: string) => {
    if (!activeStory || !user) return;
    const now = Date.now();
    const newChap: Chapter = {
      id: `chap_${now.toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      title: `Chapter ${activeStory.chapters.length + 1}`,
      order: activeStory.chapters.length,
      updatedAt: now,
      updatedBy: user.displayName,
      content,
    };
    mutateStory(activeStory.id, (s) => ({ ...s, chapters: [...s.chapters, newChap] }), { [paths.chapter(newChap.id)]: newChap }, { immediate: true });
    setActiveChapterId(newChap.id);
  };

  const handleAddChapter = () => addChapter(`=== start ===
Continue your story...
-> END`);

  const handleRenameChapter = (chapId: string, newTitle: string) => {
    if (!activeStory) return;
    mutateStory(
      activeStory.id,
      (s) => ({ ...s, chapters: s.chapters.map((c) => (c.id === chapId ? { ...c, title: newTitle } : c)) }),
      { [paths.chapterField(chapId, 'title')]: newTitle }
    );
  };

  const handleDeleteChapter = (chapId: string) => {
    if (!activeStory || activeStory.chapters.length <= 1) return;
    const filtered = activeStory.chapters.filter((c) => c.id !== chapId);
    if (activeChapterId === chapId || activeChapter?.id === chapId) {
      setActiveChapterId(filtered[0].id);
    }
    mutateStory(activeStory.id, (s) => ({ ...s, chapters: s.chapters.filter((c) => c.id !== chapId) }), { [paths.chapter(chapId)]: DELETE }, { immediate: true });
    void deleteChapterCollaboration(activeStory.id, chapId);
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
    const reordered = copy.map((c, order) => ({ ...c, order }));
    const patch: StoryPatch = {};
    reordered.forEach((c) => {
      if (activeStory.chapters.find((orig) => orig.id === c.id)?.order !== c.order) patch[paths.chapterField(c.id, 'order')] = c.order;
    });
    mutateStory(
      activeStory.id,
      (s) => ({ ...s, chapters: s.chapters.map((c) => ({ ...c, order: reordered.find((r) => r.id === c.id)?.order ?? c.order })).sort((a, b) => a.order - b.order) }),
      patch
    );
  };

  // Characters & Story Bible
  const handleAddCharacter = (char: CharacterProfile) => {
    if (!activeStory) return;
    mutateStory(activeStory.id, (s) => ({ ...s, characters: [char, ...s.characters] }), { [paths.character(char.id)]: char }, { immediate: true });
  };

  const handleUpdateCharacter = (char: CharacterProfile) => {
    if (!activeStory) return;
    mutateStory(activeStory.id, (s) => ({ ...s, characters: s.characters.map((c) => (c.id === char.id ? char : c)) }), { [paths.character(char.id)]: char }, { immediate: true });
  };

  const handleDeleteCharacter = (id: string) => {
    if (!activeStory) return;
    mutateStory(activeStory.id, (s) => ({ ...s, characters: s.characters.filter((c) => c.id !== id) }), { [paths.character(id)]: DELETE }, { immediate: true });
  };

  const handleUpdateNotes = (notes: string) => {
    if (!activeStory) return;
    mutateStory(activeStory.id, (s) => ({ ...s, notes }), { notes });
  };

  // Comments (suggestions)
  const handleAddSuggestion = (sug: StorySuggestion) => {
    if (!activeStory) return;
    const collab = collaborationRef.current;
    let enriched = sug;
    if (
      collab?.isReady &&
      sug.chapterId === activeChapterIdRef.current &&
      Number.isInteger(sug.startIndex) &&
      Number.isInteger(sug.endIndex) &&
      sug.endIndex! > sug.startIndex!
    ) {
      enriched = {
        ...sug,
        anchorStart: collab.encodeAnchor(sug.startIndex!, 0) ?? undefined,
        anchorEnd: collab.encodeAnchor(sug.endIndex!, -1) ?? undefined,
      };
    }
    mutateStory(activeStory.id, (s) => ({ ...s, suggestions: [enriched, ...s.suggestions] }), { [paths.suggestion(enriched.id)]: enriched }, { immediate: true });
    setFocusedSuggestionId(enriched.id);
  };

  const handleReplyToSuggestion = (id: string, reply: CommentReply) => {
    if (!activeStory) return;
    mutateStory(
      activeStory.id,
      (s) => ({ ...s, suggestions: s.suggestions.map((sug) => (sug.id === id ? { ...sug, replies: [...(sug.replies || []), reply] } : sug)) }),
      { [paths.suggestionField(id, 'replies')]: appendToArray(reply) },
      { immediate: true }
    );
  };

  const handleToggleSuggestion = (id: string) => {
    if (!activeStory || !user) return;
    const current = activeStory.suggestions.find((s) => s.id === id);
    if (!current) return;
    const nextStatus = current.status === 'open' ? 'resolved' : 'open';
    const resolvedBy = nextStatus === 'resolved' ? user.displayName : DELETE;
    const resolvedAt = nextStatus === 'resolved' ? Date.now() : DELETE;
    mutateStory(
      activeStory.id,
      (s) => ({
        ...s,
        suggestions: s.suggestions.map((sug) =>
          sug.id === id
            ? { ...sug, status: nextStatus, resolvedBy: nextStatus === 'resolved' ? user.displayName : undefined, resolvedAt: nextStatus === 'resolved' ? Date.now() : undefined }
            : sug
        ),
      }),
      {
        [paths.suggestionField(id, 'status')]: nextStatus,
        [paths.suggestionField(id, 'resolvedBy')]: resolvedBy,
        [paths.suggestionField(id, 'resolvedAt')]: resolvedAt,
      },
      { immediate: true }
    );
    if (nextStatus === 'resolved' && focusedSuggestionId === id) setFocusedSuggestionId(null);
  };

  const handleDeleteSuggestion = (id: string) => {
    if (!activeStory) return;
    mutateStory(activeStory.id, (s) => ({ ...s, suggestions: s.suggestions.filter((sug) => sug.id !== id) }), { [paths.suggestion(id)]: DELETE }, { immediate: true });
  };

  const handleJumpToComment = (sug: StorySuggestion) => {
    if (sug.chapterId && sug.chapterId !== activeChapter?.id && activeStory?.chapters.some((c) => c.id === sug.chapterId)) {
      setActiveChapterId(sug.chapterId);
    }
    setViewMode('sheet');
    setIsolatedSceneId(null);
    setFocusedSuggestionId(null);
    window.setTimeout(() => setFocusedSuggestionId(sug.id), 30);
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
    flushContentAutosave();
    const current = getLiveStory(activeStory);
    const restoredChapters: Chapter[] = structuredClone(version.chapters);
    const restoredCharacters: CharacterProfile[] = structuredClone(version.characters || activeStory.characters);
    const restoredSuggestions: StorySuggestion[] = structuredClone(version.suggestions || []);
    const nextRevision = activeStory.revision + 1;
    const rolledStory: Story = {
      ...activeStory,
      title: version.title,
      synopsis: version.synopsis,
      chapters: restoredChapters,
      characters: restoredCharacters,
      suggestions: restoredSuggestions,
      revision: nextRevision,
    };

    mutateStory(
      activeStory.id,
      () => rolledStory,
      {
        title: version.title,
        synopsis: version.synopsis,
        revision: nextRevision,
        chapterMap: Object.fromEntries(restoredChapters.map((c) => [c.id, c])),
        characterMap: Object.fromEntries(restoredCharacters.map((c) => [c.id, c])),
        suggestionMap: Object.fromEntries(restoredSuggestions.map((s) => [s.id, s])),
      },
      { immediate: true }
    );

    // Push restored text through each chapter's live document so every open editor updates.
    const nextActiveId = restoredChapters.some((c) => c.id === activeChapterIdRef.current)
      ? activeChapterIdRef.current
      : restoredChapters[0]?.id || '';
    for (const chapter of restoredChapters) {
      const before = current.chapters.find((c) => c.id === chapter.id)?.content;
      if (before === chapter.content) continue;
      if (chapter.id === activeChapterIdRef.current && collaborationRef.current) {
        collaborationRef.current.setText(chapter.content);
      } else if (before !== undefined) {
        void replaceChapterContentRemotely(activeStory.id, chapter.id, presenceSessionRef.current, before, chapter.content);
      }
    }
    current.chapters
      .filter((c) => !restoredChapters.some((r) => r.id === c.id))
      .forEach((c) => void deleteChapterCollaboration(activeStory.id, c.id));
    setActiveChapterId(nextActiveId);

    try {
      await flushStory(activeStory.id);
      await createStoryVersionSnapshot(rolledStory, user, `Rolled back to ${new Date(version.timestamp).toLocaleString()}`);
    } catch (error) {
      showToast(`Rollback saved locally; cloud sync will retry (${error instanceof Error ? error.message : 'network error'}).`, 'warning');
      return;
    }

    const customWebhook = settings.discordWebhookUrl?.trim();
    const envWebhook = import.meta.env.VITE_GARLEA_WEBHOOK_URL?.trim();
    const rollbackWebhook = customWebhook || envWebhook;

    if (rollbackWebhook) {
      void sendDiscordStoryNotification({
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

  const handleChangeStoryAccent = (accent: StoryAccentColor) => {
    if (!activeStory) return;
    mutateStory(activeStory.id, (s) => ({ ...s, accentColor: accent }), { accentColor: accent });
  };

  const handleUpdateStoryMetaAndColor = (storyId: string, title: string, color: StoryAccentColor) => {
    mutateStory(storyId, (s) => ({ ...s, title, accentColor: color }), { title, accentColor: color }, { immediate: true });
    showToast('Story updated!', 'success');
  };

  // Scenes (operate on the open chapter's live text)
  const chapterScenes = useMemo(
    () => (activeChapter ? parseChapterScenes(activeChapter.content) : []),
    [activeChapter?.content] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const activeSceneId = useMemo(() => {
    if (cursorLineIdx === null) return null;
    return chapterScenes.find((s) => cursorLineIdx >= s.startLineIdx && cursorLineIdx <= s.endLineIdx)?.id ?? null;
  }, [chapterScenes, cursorLineIdx]);

  /** One entry per person (a user may have several tabs open); prefer the session in this chapter. */
  const otherCollaborators = useMemo(() => {
    const byUid = new Map<string, CollaboratorPresence>();
    collaborators.forEach((person) => {
      if (person.uid === user?.uid) return;
      const existing = byUid.get(person.uid);
      if (!existing || (person.chapterId === activeChapter?.id && existing.chapterId !== activeChapter?.id) || person.updatedAt > existing.updatedAt) {
        byUid.set(person.uid, person);
      }
    });
    return [...byUid.values()];
  }, [collaborators, user?.uid, activeChapter?.id]);

  const sceneHandlers = {
    jump: (scene: ChapterSceneBlock) => {
      if (isolatedSceneId) setIsolatedSceneId(scene.id);
      setViewMode('sheet');
      flashLine(scene.startLineIdx);
      if (window.innerWidth < 768) setRightDrawer(null);
    },
    reorder: (from: number, to: number) => {
      if (!activeChapter) return;
      const reordered = reorderScenesInText(activeChapter.content, from, to);
      if (reordered !== activeChapter.content) {
        updateChapterContentById(activeChapter.id, reordered);
        showToast('Reordered scenes', 'info');
      }
    },
    add: (name: string) => {
      if (!activeChapter) return;
      const unique = uniqueSceneName(activeChapter.content, name);
      const { text, headerLineIdx } = appendScene(activeChapter.content, unique);
      updateChapterContentById(activeChapter.id, text);
      setIsolatedSceneId(null);
      window.setTimeout(() => flashLine(headerLineIdx), 50);
      showToast(`Added === ${unique} ===`, 'success');
    },
    rename: (scene: ChapterSceneBlock, newName: string) => {
      if (!activeChapter) return;
      if (chapterScenes.some((s) => s.name === newName)) {
        showToast(`A scene named "${newName}" already exists in this chapter.`, 'warning');
        return;
      }
      updateChapterContentById(activeChapter.id, renameSceneInText(activeChapter.content, scene.name, newName));
      if (isolatedSceneId === scene.id) setIsolatedSceneId(`${newName}_${scene.startLineIdx}`);
      showToast(`Renamed to "${newName}" and updated its diverts`, 'success');
    },
    remove: (sceneIndex: number) => {
      if (!activeChapter) return;
      const target = chapterScenes[sceneIndex];
      updateChapterContentById(activeChapter.id, removeSceneFromText(activeChapter.content, sceneIndex));
      if (target && isolatedSceneId === target.id) setIsolatedSceneId(null);
      showToast(`Deleted scene "${target?.title || ''}"`, 'info');
    },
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
                      setRightDrawer(null);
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
            {activeStory && otherCollaborators.length > 0 && (
              <div className="flex items-center" aria-label={`${otherCollaborators.length} collaborator${otherCollaborators.length === 1 ? '' : 's'} online`}>
                {otherCollaborators
                  .slice(0, 4)
                  .map((person) => {
                    const chapterTitle = activeStory.chapters.find((c) => c.id === person.chapterId)?.title || 'another chapter';
                    const sameChapter = person.chapterId === activeChapter?.id;
                    return (
                      <button
                        type="button"
                        key={person.uid}
                        onClick={() => {
                          if (!sameChapter && activeStory.chapters.some((c) => c.id === person.chapterId)) {
                            setActiveChapterId(person.chapterId);
                            showToast(`Following ${person.name} to ${chapterTitle}`, 'info');
                          }
                        }}
                        className={`-ml-1.5 first:ml-0 w-7 h-7 rounded-full border-2 bg-[var(--bg-surface)] text-white flex items-center justify-center text-[10px] font-bold transition-transform hover:scale-110 hover:z-10 ${sameChapter ? '' : 'opacity-60'}`}
                        style={{ borderColor: collaboratorColor(person.uid), backgroundColor: person.photoURL ? undefined : collaboratorColor(person.uid) }}
                        title={`${person.name} · ${sameChapter ? (person.isEditing ? 'typing here' : 'in this chapter') : `in ${chapterTitle} (click to follow)`}`}
                      >
                        {person.photoURL ? (
                          <img src={person.photoURL} alt="" className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          person.name.charAt(0).toUpperCase()
                        )}
                      </button>
                    );
                  })}
                {otherCollaborators.length > 4 && (
                  <span className="-ml-1.5 w-7 h-7 rounded-full border-2 border-[var(--bg-surface)] bg-black/10 dark:bg-white/15 text-[10px] font-bold flex items-center justify-center">
                    +{otherCollaborators.length - 4}
                  </span>
                )}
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

            {/* Save status: everything autosaves; the button forces an immediate sync. */}
            {activeStory && (
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={activeSaveStatus === 'saving'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeSaveStatus === 'error' ? 'border-rose-400 text-rose-600 dark:text-rose-400' : 'border-[var(--border-subtle)] hover:border-violet-400'
                }`}
                title={
                  activeSaveStatus === 'saving'
                    ? 'Syncing to the cloud…'
                    : activeSaveStatus === 'error'
                    ? 'Cloud save failed — changes are kept on this device. Click to retry.'
                    : activeSaveStatus === 'pending'
                    ? 'Unsynced changes — autosaving shortly (click or Ctrl+S to save now)'
                    : 'All changes saved to the cloud'
                }
                aria-live="polite"
              >
                {activeSaveStatus === 'saving' ? (
                  <Loader2 className="w-3 h-3 animate-spin text-amber-500" />
                ) : (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      activeSaveStatus === 'error' ? 'bg-rose-500' : activeSaveStatus === 'pending' ? 'bg-amber-500' : 'bg-emerald-500'
                    }`}
                  />
                )}
                <span className="hidden sm:inline">
                  {activeSaveStatus === 'saving' ? 'Saving' : activeSaveStatus === 'error' ? 'Retry' : activeSaveStatus === 'pending' ? 'Save' : 'Saved'}
                </span>
                <Save className="w-3 h-3 sm:hidden" />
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
            <div className="flex-1 flex flex-col h-full overflow-hidden relative min-w-0">
              <div className="flex-1 flex overflow-hidden relative">
                <StoryEditor
                  story={activeStory}
                  activeChapter={activeChapter}
                  settings={settings}
                  isFullscreen={isFullscreen}
                  isSaving={isSaving}
                  hasUnsavedChanges={activeSaveStatus !== 'saved'}
                  viewMode={viewMode}
                  onToggleFullscreen={toggleFullscreen}
                  onUpdateStoryMeta={(title, synopsis) =>
                    mutateStory(activeStory.id, (s) => ({ ...s, title, synopsis }), { title, synopsis })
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
                  onUpdateChapterById={(chapterId, content) => updateChapterContentById(chapterId, content)}
                  findOpen={findOpen}
                  onOpenFind={() => setFindOpen(true)}
                  onCloseFind={() => setFindOpen(false)}
                  highlightedLineIdx={highlightedLineIdx}
                  onCursorChange={(offset, lineIdx) => {
                    if (typeof lineIdx === 'number') setCursorLineIdx(lineIdx);
                    sendPresence({ cursorOffset: offset, ...(typeof lineIdx === 'number' ? { activeLineIdx: lineIdx } : {}) }, 150);
                  }}
                  onPointerChange={(x, y, visible = true) => {
                    sendPresence({ pointerX: x, pointerY: y, pointerVisible: visible }, 100);
                  }}
                  onEditingChange={(editing) => {
                    sendPresence({ isEditing: editing }, 150);
                  }}
                  collaborators={collaborators}
                  currentUserId={user.uid}
                  onOpenCharacters={() => openDrawer('characters')}
                  onOpenSuggestions={(quote, lineIdx, startIndex, endIndex) => {
                    setCommentDraft(
                      quote
                        ? {
                            quote,
                            chapterId: activeChapter.id,
                            lineIdx,
                            start: Number.isInteger(startIndex) ? startIndex : undefined,
                            end: Number.isInteger(endIndex) ? endIndex : undefined,
                          }
                        : null
                    );
                    setFocusedSuggestionId(null);
                    openDrawer('comments');
                  }}
                  onFocusSuggestion={(id) => {
                    setFocusedSuggestionId(id);
                    openDrawer('comments');
                  }}
                  onToast={showToast}
                  comments={commentRanges}
                  draftCommentRange={
                    rightDrawer === 'comments' &&
                    commentDraft?.chapterId === activeChapter.id &&
                    commentDraft.start !== undefined &&
                    commentDraft.end !== undefined
                      ? { start: commentDraft.start, end: commentDraft.end }
                      : null
                  }
                  focusedCommentId={rightDrawer === 'comments' ? focusedSuggestionId : null}
                  onCommentClick={(id) => {
                    setFocusedSuggestionId(id);
                    openDrawer('comments');
                  }}
                  anchorApi={anchorApi}
                  isolatedSceneId={isolatedSceneId}
                  onIsolatedSceneChange={setIsolatedSceneId}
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

            {rightDrawer === 'scenes' && (
              <ScenesDrawer
                chapterTitle={activeChapter.title}
                scenes={chapterScenes}
                activeSceneId={activeSceneId}
                isolatedSceneId={isolatedSceneId}
                onClose={() => setRightDrawer(null)}
                onJumpToScene={sceneHandlers.jump}
                onToggleIsolateScene={(sceneId) => setIsolatedSceneId((curr) => (curr === sceneId ? null : sceneId))}
                onReorderScenes={sceneHandlers.reorder}
                onAddScene={sceneHandlers.add}
                onRenameScene={sceneHandlers.rename}
                onDeleteScene={sceneHandlers.remove}
              />
            )}

            {rightDrawer === 'characters' && (
              <CharactersDrawer
                onClose={() => setRightDrawer(null)}
                characters={activeStory.characters}
                currentUserName={user.displayName || 'Writer'}
                notes={activeStory.notes || ''}
                onUpdateNotes={handleUpdateNotes}
                onAddCharacter={handleAddCharacter}
                onUpdateCharacter={handleUpdateCharacter}
                onDeleteCharacter={handleDeleteCharacter}
              />
            )}

            {rightDrawer === 'comments' && (
              <SuggestionsDrawer
                onClose={() => {
                  setRightDrawer(null);
                  setCommentDraft(null);
                  setFocusedSuggestionId(null);
                }}
                suggestions={activeStory.suggestions}
                chapters={activeStory.chapters}
                activeChapterId={activeChapter.id}
                currentUser={user}
                draft={commentDraft}
                onClearDraft={() => setCommentDraft(null)}
                onAddSuggestion={handleAddSuggestion}
                onReply={handleReplyToSuggestion}
                onToggleStatus={handleToggleSuggestion}
                onDeleteSuggestion={handleDeleteSuggestion}
                onJumpToComment={handleJumpToComment}
                detachedIds={detachedCommentIds}
                focusedId={focusedSuggestionId}
                onAnnounceSuggestions={() => setAnnounceModalOpen(true)}
              />
            )}

            {!rightDrawer && !splitPlaytestOpen && (
              <DrawerEdgeTabs
                tabs={[
                  { id: 'scenes', label: 'Scenes', count: chapterScenes.length, icon: ListTree, tone: 'emerald', onOpen: () => openDrawer('scenes') },
                  { id: 'characters', label: 'Characters', count: activeStory.characters.length, icon: Users, tone: 'amber', onOpen: () => openDrawer('characters') },
                  {
                    id: 'comments',
                    label: 'Comments',
                    count: activeStory.suggestions.filter((s) => s.status === 'open').length,
                    icon: MessageSquarePlus,
                    tone: 'sky',
                    onOpen: () => openDrawer('comments'),
                  },
                ]}
              />
            )}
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
        onNewChapter={() => addChapter('=== new_scene ===\nWrite your new chapter here...\n-> END')}
        onSaveAndSync={() => handleSaveAndSync('edited')}
        onOpenFindReplace={() => setFindOpen(true)}
        onOpenPlaytest={() => setPlaytestOpen(true)}
        onOpenFlowchart={() => setFlowchartOpen(true)}
        onOpenHistory={() => void handleOpenHistory()}
        onOpenCharacters={() => openDrawer('characters')}
        onOpenSuggestions={() => openDrawer('comments')}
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
              activeStory.revision === 1 ? 'uploaded' : 'edited';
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
