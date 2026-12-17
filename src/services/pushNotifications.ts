const API_BASE = 'https://tea-backend-one.vercel.app';

export async function getPushConfig(): Promise<{ enabled: boolean; publicKey: string | null }> {
  const response = await fetch(`${API_BASE}/push-config`);
  if (!response.ok) throw new Error('无法读取手机推送配置');
  return response.json();
}

export async function savePushSubscription(subscription: PushSubscriptionJSON): Promise<void> {
  const response = await fetch(`${API_BASE}/push-subscriptions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ subscription }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '保存手机推送订阅失败');
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const response = await fetch(`${API_BASE}/push-subscriptions`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpoint }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '关闭手机推送失败');
}
