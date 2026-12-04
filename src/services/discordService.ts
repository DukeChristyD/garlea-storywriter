import { Auth, signInAnonymously } from 'firebase/auth';
import { UserProfile } from '../types/story';

export function beginDiscordSignIn(): void {
  const clientId = import.meta.env.VITE_DISCORD_CLIENT_ID?.trim();
  const configuredRedirectUri = import.meta.env.VITE_DISCORD_REDIRECT_URI?.trim();
  if (!clientId || !configuredRedirectUri) {
    throw new Error('Discord OAuth is not configured. Set VITE_DISCORD_CLIENT_ID and VITE_DISCORD_REDIRECT_URI.');
  }
  const redirectUri = new URL(configuredRedirectUri).toString();
  const stateBytes = crypto.getRandomValues(new Uint8Array(24));
  const state = Array.from(stateBytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem('garlea_discord_oauth_state', state);
  const url = new URL('https://discord.com/api/oauth2/authorize');
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'token');
  url.searchParams.set('scope', 'identify guilds guilds.members.read');
  url.searchParams.set('state', state);
  window.location.assign(url.toString());
}

export async function completeDiscordSignIn(auth: Auth): Promise<UserProfile | null> {
  const hash = window.location.hash;
  if (!hash) return null;
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const token = params.get('access_token');
  const returnedState = params.get('state');
  const oauthError = params.get('error_description') || params.get('error');
  if (oauthError) {
    window.history.replaceState(null, document.title, `${window.location.pathname}${window.location.search}`);
    throw new Error('Discord authorization was not completed. Please try again.');
  }
  if (!token) return null;
  const expectedState = sessionStorage.getItem('garlea_discord_oauth_state');
  sessionStorage.removeItem('garlea_discord_oauth_state');
  if (!expectedState || returnedState !== expectedState) {
    window.history.replaceState(null, document.title, `${window.location.pathname}${window.location.search}`);
    throw new Error('Discord sign-in could not be verified. Please try again.');
  }
  window.history.replaceState(null, document.title, `${window.location.pathname}${window.location.search}`);

  const guildId = import.meta.env.VITE_DISCORD_GUILD_ID?.trim();
  if (!guildId) throw new Error('Discord server gate is not configured. Set VITE_DISCORD_GUILD_ID.');
  const headers = { Authorization: `Bearer ${token}` };
  const [userResponse, guildResponse] = await Promise.all([
    fetch('https://discord.com/api/users/@me', { headers }),
    fetch('https://discord.com/api/users/@me/guilds', { headers }),
  ]);
  if (!userResponse.ok || !guildResponse.ok) throw new Error('Discord sign-in failed. Please try again.');
  const discordUser = await userResponse.json();
  const guilds: Array<{ id: string; name: string }> = await guildResponse.json();
  const guild = guilds.find((item) => item.id === guildId);
  if (!guild) throw new Error('You must join the Garlea Discord server before accessing the shared workspace.');
  const memberResponse = await fetch(`https://discord.com/api/users/@me/guilds/${guildId}/member`, { headers });
  if (!memberResponse.ok) throw new Error('Could not read your server nickname. Reconnect Discord and approve the requested server-member access.');
  const member = await memberResponse.json();

  const firebaseCredential = await signInAnonymously(auth);
  return {
    uid: firebaseCredential.user.uid,
    discordUserId: discordUser.id,
    displayName: member.nick || discordUser.global_name || discordUser.username || 'Discord Writer',
    discordUsername: discordUser.username || 'Discord Writer',
    email: '',
    photoURL: discordUser.avatar
      ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png`
      : '',
    discordServerId: guild.id,
    discordServerName: guild.name,
  };
}

export interface DiscordNotificationPayload {
  webhookUrl?: string;
  action: 'uploaded' | 'edited' | 'rolled_back' | 'broadcast';
  userName: string;
  discordUsername?: string;
  userEmail?: string;
  storyTitle: string;
  chapterTitle?: string;
  wordCount?: number;
  revision?: number;
}

export function createDiscordStoryEmbed(payload: DiscordNotificationPayload) {
  const now = new Date();
  const formattedTime =
    now.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }) +
    ', ' +
    now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

  const actionVerb =
    payload.action === 'uploaded'
      ? 'uploaded a new story'
      : payload.action === 'rolled_back'
      ? 'rolled back a story version'
      : payload.action === 'broadcast'
      ? 'broadcasted suggestions for review'
      : 'edited a story';

  // Discord Embed Color Palette matching Garlea screenshot
  // uploaded: Emerald green (0x10b981)
  // edited: Amber / Orange (0xf59e0b)
  // rolled_back: Indigo / Blurple (0x6366f1)
  // broadcast: Sky blue (0x3b82f6)
  const colorMap: Record<string, number> = {
    uploaded: 0x10b981,
    edited: 0xf59e0b,
    rolled_back: 0x6366f1,
    broadcast: 0x3b82f6,
  };

  const fields: Array<{ name: string; value: string; inline?: boolean }> = [];

  if (payload.chapterTitle) {
    fields.push({
      name: payload.action === 'broadcast' ? 'Channel' : 'Active Chapter',
      value: payload.chapterTitle,
      inline: true,
    });
  }

  if (typeof payload.wordCount === 'number') {
    fields.push({
      name: payload.action === 'broadcast' ? 'Open Suggestions' : 'Total Words',
      value:
        payload.action === 'broadcast'
          ? `${payload.wordCount} thread${payload.wordCount === 1 ? '' : 's'}`
          : `${payload.wordCount.toLocaleString()} words`,
      inline: true,
    });
  }

  if (typeof payload.revision === 'number') {
    fields.push({
      name: 'Revision',
      value: `v${payload.revision}`,
      inline: true,
    });
  }

  return {
    username: 'Garlea Story Studio',
    embeds: [
      {
        title: `📖 ${payload.storyTitle}`,
        description: `**${payload.userName}** (@${payload.discordUsername || payload.userName}) has ${actionVerb} on **${formattedTime}**.`,
        color: colorMap[payload.action] || 0x10b981,
        fields,
        footer: {
          text: `Garlea Collaborative Engine • ${payload.userEmail || payload.userName}`,
        },
        timestamp: now.toISOString(),
      },
    ],
  };
}

export async function sendDiscordStoryNotification(
  payload: DiscordNotificationPayload
): Promise<{ ok: boolean; error?: string }> {
  const url = payload.webhookUrl?.trim() || import.meta.env.VITE_GARLEA_WEBHOOK_URL?.trim();
  if (!url) {
    return { ok: false, error: 'No Discord Webhook URL configured.' };
  }

  const body = createDiscordStoryEmbed(payload);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const text = await res.text();
      return { ok: false, error: `Discord responded with ${res.status}: ${text}` };
    }
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Network error sending Discord webhook.',
    };
  }
}

export async function sendGarleaPublishWebhook(
  params:
    | {
        storyTitle: string;
        chapterTitle: string;
        authorName: string;
        discordUsername?: string;
        userEmail?: string;
        wordCount?: number;
        revision?: number;
        action?: 'uploaded' | 'edited' | 'rolled_back';
      }
    | string,
  legacyChapterTitle?: string,
  legacyAuthorName?: string
): Promise<void> {
  const url = import.meta.env.VITE_GARLEA_WEBHOOK_URL?.trim();
  if (!url) throw new Error('VITE_GARLEA_WEBHOOK_URL is not configured.');

  const payload: DiscordNotificationPayload =
    typeof params === 'string'
      ? {
          webhookUrl: url,
          action: 'uploaded',
          userName: legacyAuthorName || 'Writer',
          storyTitle: params,
          chapterTitle: legacyChapterTitle,
        }
      : {
          webhookUrl: url,
          action: params.action || 'uploaded',
          userName: params.authorName || 'Writer',
          discordUsername: params.discordUsername,
          userEmail: params.userEmail,
          storyTitle: params.storyTitle,
          chapterTitle: params.chapterTitle,
          wordCount: params.wordCount,
          revision: params.revision,
        };

  const res = await sendDiscordStoryNotification(payload);
  if (!res.ok) {
    throw new Error(res.error || 'Discord webhook delivery failed.');
  }
}
