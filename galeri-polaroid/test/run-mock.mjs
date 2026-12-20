import { startMock } from './mock-telegram.mjs';
await startMock(9911);
console.log('mock siap');
setInterval(() => {}, 1 << 30);
