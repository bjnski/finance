import { createContext, useContext } from 'react';

export type ToastTone = 'success' | 'danger';
export type Notify = (message: string, tone?: ToastTone) => void;

export const ToastCtx = createContext<Notify>(() => {});

/** Shows a short message at the bottom of the screen. */
export const useToast = () => useContext(ToastCtx);
