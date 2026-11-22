export interface DiscordNotificationPayload {
  webhookUrl: string;
  action: 'uploaded' | 'edited' | 'rolled_back';
  userName: string;
  userEmail?: string;
  storyTitle: string;
  chapterTitle?: string;
  wordCount?: number;
  revision?: number;
}

export async function sendDiscordStoryNotification(
  payload: DiscordNotificationPayload
): Promise<{ ok: boolean; error?: string }> {
  const url = payload.webhookUrl?.trim();
  if (!url) {
    return { ok: false, error: 'No Discord Webhook URL configured.' };
  }

  const now = new Date();
  const formattedTime = now.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const actionVerb =
    payload.action === 'uploaded'
      ? 'uploaded a new story'
      : payload.action === 'rolled_back'
      ? 'rolled back a story version'
      : 'edited a story';

  const colorMap = {
    uploaded: 0x10b981, // Emerald
    edited: 0xf59e0b,   // Amber
    rolled_back: 0x6366f1, // Indigo
  };

  const body = {
    username: 'Garlea Story Studio',
    embeds: [
      {
        title: `📖 ${payload.storyTitle}`,
        description: `**${payload.userName}** has ${actionVerb} on **${formattedTime}**.`,
        color: colorMap[payload.action],
        fields: [
          ...(payload.chapterTitle
            ? [{ name: 'Active Chapter', value: payload.chapterTitle, inline: true }]
            : []),
          ...(typeof payload.wordCount === 'number'
            ? [{ name: 'Total Words', value: `${payload.wordCount.toLocaleString()} words`, inline: true }]
            : []),
          ...(typeof payload.revision === 'number'
            ? [{ name: 'Revision', value: `v${payload.revision}`, inline: true }]
            : []),
        ],
        footer: {
          text: `Garlea Collaborative Engine • ${payload.userEmail || payload.userName}`,
        },
        timestamp: now.toISOString(),
      },
    ],
  };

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
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Network error sending Discord webhook.' };
  }
}
