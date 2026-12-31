import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
    listeners.add(listener);

    return () => listeners.delete(listener);
};

export const useDark = () =>
    useSyncExternalStore(
        subscribe,
        () => document.documentElement.classList.contains('dark'),
        () => false,
    );

export function setDark(dark: boolean) {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('nexus.tema', dark ? 'gelap' : 'terang');
    listeners.forEach((listener) => listener());
}
