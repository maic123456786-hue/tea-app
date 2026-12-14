export function createChatRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.random() * 16 | 0;
    return (char === 'x' ? random : (random & 0x3 | 0x8)).toString(16);
  });
}

export interface ChatApiResponse {
  reply?: string;
  reasoning?: string;
  message?: string;
  error?: string;
}

const API_ENDPOINT = 'https://tea-backend-one.vercel.app/chat';

/**
 * Send a chat message to the tea backend service
 */
export async function sendChatMessage(
  message: string,
  sessionId: number = 1,
  requestId: string = createChatRequestId(),
  imageUrl?: string,
  imagePath?: string
): Promise<{ reply: string; reasoning: string }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000); // 120s timeout

  try {
    const response = await fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: message.trim(),
        sessionId: Number(sessionId) || 1,
        requestId,
        ...(imagePath ? { imagePath } : {}),
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`请求失败 (${response.status}): 无法连接到 tea 的家服务`);
    }

    const data: ChatApiResponse = await response.json();

          if (data.reply) {
        return {
          reply: data.reply,
          reasoning: data.reasoning || ''
        };
      }

      if (data.message && typeof data.message === 'string') {
        return {
          reply: data.message,
          reasoning: data.reasoning || ''
        };
      }

    throw new Error('未收到有效的回复内容');
  } catch (error: unknown) {
    clearTimeout(timeoutId);
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        throw new Error('请求超时，tea 好像在用心沏茶，请稍后重试哦～');
      }
      throw error;
    }
    throw new Error('网络请求异常，请检查网络连接');
  }
}

const CALENDAR_API_ENDPOINT =
  'https://tea-backend-one.vercel.app/calendar-reply';

export async function sendCalendarReply(
  date: string,
  emoji: string,
  note: string,
  sessionId: number = 1
): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  try {
    const response = await fetch(CALENDAR_API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        date,
        emoji,
        note,
        sessionId: Number(sessionId) || 1,
      }),
      signal: controller.signal,
    });

    const data: { reply?: string; error?: string } =
      await response.json();

    if (!response.ok || !data.reply) {
      throw new Error(
        data.error || '获取日历回信失败，请稍后重试'
      );
    }

    return data.reply;
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('日历回信等待超时，请稍后重试');
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}


export interface ChatSession {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
  persona_name?: string | null;
  persona_personality?: string | null;
  persona_relationship?: string | null;
}

export interface ChatPersonaUpdate {
  name: string;
  persona_name: string;
  persona_personality: string;
  persona_relationship: string;
}

const SESSIONS_API_ENDPOINT = 'https://tea-backend-one.vercel.app/sessions';
const HISTORY_API_ENDPOINT = 'https://tea-backend-one.vercel.app/history';

export async function fetchChatSessions(): Promise<ChatSession[]> {
  const response = await fetch(SESSIONS_API_ENDPOINT);
  if (!response.ok) throw new Error('获取会话列表失败');
  const data: { sessions?: ChatSession[] } = await response.json();
  return data.sessions || [];
}

export async function updateChatSessionPersona(sessionId: number, updates: ChatPersonaUpdate): Promise<ChatSession> {
  const response = await fetch(`${SESSIONS_API_ENDPOINT}/${encodeURIComponent(String(sessionId))}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  const data: { session?: ChatSession; error?: string } = await response.json();
  if (!response.ok || !data.session) throw new Error(data.error || '保存角色设定失败');
  return data.session;
}

export async function createChatSession(name: string): Promise<ChatSession> {
  const response = await fetch(SESSIONS_API_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const data: { session?: ChatSession; error?: string } = await response.json();
  if (!response.ok || !data.session) throw new Error(data.error || '创建会话失败');
  return data.session;
}

export async function fetchChatHistory(sessionId: number): Promise<Array<{
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  request_id?: string | null;
  reasoning_content?: string | null;
  image_url?: string;
  image_path?: string;
}>> {
  const response = await fetch(`${HISTORY_API_ENDPOINT}?sessionId=${encodeURIComponent(String(sessionId))}`);
  if (!response.ok) throw new Error('读取聊天记录失败');
  const data: { history?: Array<{
    role: 'user' | 'assistant';
    content: string;
    created_at: string;
    request_id?: string | null;
    reasoning_content?: string | null;
    image_url?: string;
    image_path?: string;
  }> } = await response.json();
  return data.history || [];
}


const CHAT_IMAGE_API_ENDPOINT = 'https://tea-backend-one.vercel.app/chat-image';

export async function uploadChatImage(file: File, sessionId: number): Promise<{ imageUrl: string; imagePath: string }> {
  if (!file.type.startsWith('image/')) throw new Error('请选择图片文件');
  const bitmap = await createImageBitmap(file);
  let maxSide = 1280;
  let quality = 0.78;
  let canvas = document.createElement('canvas');
  let imageData = '';

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d');
    if (!context) {
      bitmap.close();
      throw new Error('无法处理这张图片');
    }
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    imageData = canvas.toDataURL('image/webp', quality);
    if (imageData.length <= 3_500_000) break;
    maxSide = Math.round(maxSide * 0.8);
    quality = Math.max(0.58, quality - 0.08);
  }
  bitmap.close();

  if (!imageData || imageData.length > 3_500_000) {
    throw new Error('这张图片太大了，请换一张图片再试。');
  }

  const response = await fetch(CHAT_IMAGE_API_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, mimeType: 'image/webp', imageData }),
  });
  const data: { imageUrl?: string; imagePath?: string; error?: string } = await response.json();
  if (!response.ok || !data.imageUrl || !data.imagePath) throw new Error(data.error || '图片上传失败');
  return { imageUrl: data.imageUrl, imagePath: data.imagePath };
}
