import { createCharacterKitIpc, verifyApprovalEnvelope } from '@colorado-startups/character-kit/app';

interface ApprovalView {
  payload: string;
  digest: string;
}

interface TauriCore {
  invoke<T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T>;
}

const tauri = (globalThis as { __TAURI__?: { core?: TauriCore } }).__TAURI__?.core;
const kitIpc = tauri ? createCharacterKitIpc({ invoke: (cmd, args) => tauri.invoke(cmd, args) }) : null;

window.addEventListener('DOMContentLoaded', async () => {
  const out = document.getElementById('payloadOut');
  const approveBtn = document.getElementById('approveBtn') as HTMLButtonElement | null;
  const cancelBtn = document.getElementById('cancelBtn') as HTMLButtonElement | null;
  if (approveBtn) approveBtn.disabled = true;
  let digest = '';
  let verifiedHex = '';
  if (kitIpc) {
    if (cancelBtn) cancelBtn.onclick = () => void kitIpc.approveAnswer(false, digest);
    if (out) {
      try {
        const view = (await kitIpc.approveReady()) as ApprovalView;
        digest = typeof view?.digest === 'string' ? view.digest : '';
        const check = await verifyApprovalEnvelope(view);
        out.textContent = check.verified ? view.payload : 'SHA-256 verification failed.';
        if (check.verified) {
          verifiedHex = check.computedHex;
          if (approveBtn) {
            approveBtn.disabled = false;
            approveBtn.onclick = () => {
              if (!verifiedHex) return;
              void kitIpc.approveAnswer(true, verifiedHex);
            };
          }
        }
      } catch (err) {
        out.textContent = `Could not load deploy summary (${err instanceof Error ? err.message : String(err)}).`;
      }
    }
  }
});
