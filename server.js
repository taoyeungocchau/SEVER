const http = require("http");
const PORT = process.env.PORT || 8080;
const rooms = new Map();

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  let body = "";
  req.on("data", chunk => { body += chunk; });
  req.on("end", () => {
    res.writeHead(200, { "Content-Type": "application/json" });
    try {
      const msg = JSON.parse(body || "{}");

      if (msg.type === "HOST") {
        let code;
        do { code = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(code));
        rooms.set(code, { hostQueue: [], clientQueue: [], lastActive: Date.now() });
        res.end(JSON.stringify({ type: "HOSTED", code }));
        return;
      }

      if (msg.type === "JOIN") {
        const room = rooms.get(String(msg.code || ""));
        if (!room) {
          res.end(JSON.stringify({ type: "NAH" }));
        } else {
          res.end(JSON.stringify({ type: "JOINED" }));
        }
        return;
      }

      if (msg.type === "SYNC") {
        const room = rooms.get(String(msg.code || ""));
        if (!room) {
          res.end(JSON.stringify({ type: "NAH" }));
          return;
        }
        room.lastActive = Date.now();
        const isHost = (msg.role === "host");
        if (msg.packets && msg.packets.length > 0) {
          if (isHost) room.clientQueue.push(...msg.packets);
          else room.hostQueue.push(...msg.packets);
        }
        const out = isHost ? room.hostQueue.splice(0) : room.clientQueue.splice(0);
        res.end(JSON.stringify({ type: "OK", packets: out }));
        return;
      }
    } catch (e) {}
    res.end(JSON.stringify({ type: "NAH" }));
  });
});

setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rooms) if (now - v.lastActive > 120000) rooms.delete(k);
}, 30000);

server.listen(PORT, () => console.log("HTTP Relay running on " + PORT));
