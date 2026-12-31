import { create } from 'zustand';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface PwaInstallState {
  deferredPrompt: BeforeInstallPromptEvent | null;
  isInstalled: boolean;
  isStandalone: boolean;
  setDeferredPrompt: (event: BeforeInstallPromptEvent | null) => void;
  setInstalled: (installed: boolean) => void;
  setStandalone: (standalone: boolean) => void;
}

export function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone =
    'standalone' in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return mediaStandalone || iosStandalone;
}

export const usePwaInstallStore = create<PwaInstallState>((set) => ({
  deferredPrompt: null,
  isInstalled: detectStandalone(),
  isStandalone: detectStandalone(),
  setDeferredPrompt: (deferredPrompt) => set({ deferredPrompt }),
  setInstalled: (isInstalled) => set({ isInstalled }),
  setStandalone: (isStandalone) => set({ isStandalone }),
}));

let initialized = false;

export function initPwaInstallListeners(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  const store = usePwaInstallStore.getState();
  store.setStandalone(detectStandalone());

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    usePwaInstallStore.getState().setDeferredPrompt(event as BeforeInstallPromptEvent);
  });

  window.addEventListener('appinstalled', () => {
    const state = usePwaInstallStore.getState();
    state.setDeferredPrompt(null);
    state.setInstalled(true);
  });

  if (typeof window.matchMedia === 'function') {
    const media = window.matchMedia('(display-mode: standalone)');
    media.addEventListener('change', (e) => {
      usePwaInstallStore.getState().setStandalone(e.matches);
    });
  }
}

export async function promptPwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const promptEvent = usePwaInstallStore.getState().deferredPrompt;
  if (!promptEvent) return 'unavailable';

  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  if (choice.outcome === 'accepted') {
    usePwaInstallStore.getState().setDeferredPrompt(null);
  }
  return choice.outcome;
}
