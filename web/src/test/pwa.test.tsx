import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { usePwaInstallStore, type BeforeInstallPromptEvent } from '../lib/pwa';
import { queryClient } from '../lib/queryClient';

vi.mock('../lib/env', () => ({
  env: { supabaseUrl: '', supabasePublishableKey: '' },
  hasSupabaseConfig: () => false,
}));

describe('PWA Install App experience', () => {
  beforeEach(() => {
    window.localStorage.clear();
    queryClient.clear();
    usePwaInstallStore.setState({
      deferredPrompt: null,
      isInstalled: false,
      isStandalone: false,
    });
    window.history.pushState({}, '', '/settings');
  });

  it('shows browser instructions when install prompt is unavailable', async () => {
    render(<App />);
    expect(
      await screen.findByText(/In Microsoft Edge or Google Chrome, click the/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install App' })).not.toBeInTheDocument();
  });

  it('shows Install App button when deferredPrompt exists and handles acceptance', async () => {
    const promptFn = vi.fn().mockResolvedValue(undefined);
    const fakeEvent = {
      prompt: promptFn,
      userChoice: Promise.resolve({ outcome: 'accepted' as const, platform: 'web' }),
    } as unknown as BeforeInstallPromptEvent;

    usePwaInstallStore.getState().setDeferredPrompt(fakeEvent);
    render(<App />);

    const installBtn = await screen.findByRole('button', { name: 'Install App' });
    fireEvent.click(installBtn);

    expect(promptFn).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText('Installation started. FollowThrough will open in its own window.'),
    ).toBeInTheDocument();
  });

  it('hides install button when running in standalone mode', async () => {
    usePwaInstallStore.getState().setStandalone(true);
    render(<App />);

    expect(
      await screen.findByText('FollowThrough is installed and ready in its own app window.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install App' })).not.toBeInTheDocument();
  });
});
