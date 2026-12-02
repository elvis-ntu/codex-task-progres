// This setup runs only in the extension settings page, never in the chat page.
export const nativeOrigin = 'http://127.0.0.1:8789';
export const nativeHost = 'com.taskprogress.live';
const keyPattern = /^[0-9a-f]{64}$/;

// Verify the actual local relay and the installation key before persisting any
// settings. Do not send a credential to an arbitrary user-supplied origin.
export async function verifyNativeBootstrap(reply, request = fetch) {
  if (reply?.ok !== true || typeof reply.installKey !== 'string' || !keyPattern.test(reply.installKey))
    throw new Error('native-host-not-configured');
  const options = { credentials:'omit', redirect:'error', cache:'no-store', signal:AbortSignal.timeout(2500) };
  const health = await request(nativeOrigin + '/health', options);
  if (!health.ok || (await health.json())?.nativeSession !== true)
    throw new Error('native-relay-not-enabled');
  const probe = Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2,'0')).join('');
  const response = await request(nativeOrigin + '/native-progress-state', {
    ...options, headers:{Authorization:'Bearer ' + probe,'X-Task-Progress-Install-Key':reply.installKey},
  });
  if (!response.ok || await response.json() !== null) throw new Error('native-relay-auth-failed');
  return reply.installKey;
}
