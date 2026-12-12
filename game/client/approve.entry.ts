interface TauriCore {
  invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}

const tauri = (globalThis as { __TAURI__?: { core?: TauriCore } }).__TAURI__?.core;

window.addEventListener('DOMContentLoaded', async () => {
  const out = document.getElementById('payloadOut');
  const approveBtn = document.getElementById('approveBtn');
  const cancelBtn = document.getElementById('cancelBtn');
  if (tauri) {
    if (approveBtn) approveBtn.onclick = () => void tauri.invoke('approve_answer', { approved: true });
    if (cancelBtn) cancelBtn.onclick = () => void tauri.invoke('approve_answer', { approved: false });
    if (out) {
      try {
        out.textContent = await tauri.invoke<string>('approve_ready');
      } catch (err) {
        out.textContent = `Could not load deploy summary (${err instanceof Error ? err.message : String(err)}).`;
      }
    }
  }
});
