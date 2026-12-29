import { runProgram } from './bot/program.ts';

await runProgram(process.env, globalThis.fetch);
