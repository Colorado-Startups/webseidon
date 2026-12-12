interface TauriCore {
  invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}

const tauri = (globalThis as { __TAURI__?: { core?: TauriCore } }).__TAURI__?.core;

window.addEventListener('DOMContentLoaded', async () => {
  const out = document.getElementById('payloadOut');
  const approveBtn = document.getElementById('approveBtn') as HTMLButtonElement | null;
  const cancelBtn = document.getElementById('cancelBtn') as HTMLButtonElement | null;
  if (approveBtn) approveBtn.disabled = true;
  if (tauri) {
    if (cancelBtn) cancelBtn.onclick = () => void tauri.invoke('approve_answer', { approved: false });
    if (out) {
      try {
        out.textContent = await tauri.invoke<string>('approve_ready');
        if (approveBtn) {
          approveBtn.disabled = false;
          approveBtn.onclick = () => void tauri.invoke('approve_answer', { approved: true });
        }
      } catch (err) {
        out.textContent = `Could not load deploy summary (${err instanceof Error ? err.message : String(err)}).`;
      }
    }
  }
});
