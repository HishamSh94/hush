// What a page can ask of the Hush Party phone app (apps/tv-android, PhoneActivity.kt). In a browser there is no app.
// An older app may not know a newer wish yet, so always call with "?.": phoneApp()?.sideways?.(true)

export interface PhoneApp {
  /** The strips behind the clock and the Back bar take the night colour. */
  night?(on: boolean): void;
  /** The screen doesn't switch itself off. */
  awake?(on: boolean): void;
  /** Turns the screen sideways (either way round) and hides the clock and the Back bar. */
  sideways?(on: boolean): void;
  /** Opens our Google sign-in link in the phone's browser (Google refuses it inside an app). False: there is none. */
  google?(url: string): boolean;
}

export const phoneApp = (): PhoneApp | undefined =>
  typeof window === 'undefined' ? undefined : (window as unknown as { HushApp?: PhoneApp }).HushApp;
