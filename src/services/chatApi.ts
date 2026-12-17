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

const PROFILE_API_ENDPOINT = 'https://tea-backend-one.vercel.app/profile';

export async function updateChatProfile(aiRemarkName: string, userRemarkName: string): Promise<void> {
  const response = await fetch(PROFILE_API_ENDPOINT, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ aiRemarkName, userRemarkName }),
  });
  const data: { error?: string } = await response.json();
  if (!response.ok) throw new Error(data.error || '备注同步失败');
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

function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        // Some Android gallery providers omit the MIME type. Keep the raw
        // bytes and label them as generic binary for server-side detection.
        resolve(reader.result.replace(/^data:;base64,/, 'data:application/octet-stream;base64,'));
      } else reject(new Error('无法读取这张图片文件'));
    };
    reader.onerror = () => reject(new Error('读取图片失败，请重新选择图片'));
    reader.onabort = () => reject(new Error('图片读取已取消'));
    reader.readAsDataURL(file);
  });
}

export async function uploadChatImage(file: File, sessionId: number): Promise<{ imageUrl: string; imagePath: string }> {
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('图片不能超过 8MB，请选择较小的原图');
  }

  // Read the original bytes only. Do not decode or draw the image in the
  // mobile browser; the backend normalizes formats with Sharp instead.
  const imageData = await readImageAsDataUrl(file);
  const response = await fetch(CHAT_IMAGE_API_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, imageData }),
  });
  const data: { imageUrl?: string; imagePath?: string; error?: string } = await response.json();
  if (!response.ok || !data.imageUrl || !data.imagePath) throw new Error(data.error || '图片上传失败');
  return { imageUrl: data.imageUrl, imagePath: data.imagePath };
}
