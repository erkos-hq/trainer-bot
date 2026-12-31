import { Refused, TryAgain, type Clock } from './telegram.ts';

/** What the bot gets from outside, so that a test can control it. */
export interface Tools { clock: Clock; print: (line: string) => void }
export type KeepTrying = <T>(call: () => Promise<T>) => Promise<T>;

const LONGEST_STEP = 60;
/** Node's timer runs out at once if the number is very large, so also a wait that Telegram asks for has an end. */
const LONGEST_WAIT = 3600;

/** Repeats a call until Telegram responds. The failures of all calls count together, so the bot needs exactly one of these. */
export function createKeepTrying({ clock, print }: Tools): KeepTrying {
  let failures = 0;

  function endOutage(): void {
    if (failures > 0) print('Connected to Telegram.');
    failures = 0;
  }

  return async (call) => {
    for (;;) {
      try {
        const result = await call();
        endOutage();
        return result;
      } catch (error) {
        // Telegram responded, so the connection is back.
        if (error instanceof Refused) endOutage();
        if (!(error instanceof TryAgain)) throw error;
        if (failures === 0) {
          print(`Telegram cannot be reached, or does not answer right now (${error.message}). The bot keeps trying. You do not have to start it again.`);
        }
        const seconds = secondsToWait(error.seconds, failures);
        failures += 1;
        await clock.wait(seconds * 1000);
      }
    }
  };
}

/** The longer one of what Telegram asked for and the next step in the row 1, 2, 4, 8, 16, 32, 60, 60. */
function secondsToWait(asked: number | null, failures: number): number {
  const step = Math.min(2 ** failures, LONGEST_STEP);
  return Math.min(Math.max(asked ?? 0, step), LONGEST_WAIT);
}
