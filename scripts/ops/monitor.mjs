import { setTimeout as pause } from "node:timers/promises";

let previous;
let stopping = false;
process.on("SIGTERM", () => {
  stopping = true;
});
while (!stopping) {
  const ready = await fetch("http://app:3000/api/readiness", {
    signal: AbortSignal.timeout(5000),
    redirect: "error",
  }).then(
    async (reply) => {
      await reply.body?.cancel();
      return reply.ok;
    },
    () => false,
  );
  if (ready !== previous) {
    const line = JSON.stringify({
      time: new Date().toISOString(),
      appReady: ready,
    });
    if (ready) console.log(line);
    else console.error(line);
    previous = ready;
  }
  await pause(15000);
}
