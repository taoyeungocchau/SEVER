const WebSocket = require("ws");
const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });
const rooms = new Map();

wss.on("connection", (ws) => {
  ws.roomCode = null;
  ws.role = null;

  ws.on("message", (data, isBinary) => {
    const str = data.toString().replace(/\0/g, "").trim();
    if (!isBinary || str.startsWith("{")) {
      try {
        const msg = JSON.parse(str);
        if (msg.type === "HOST") {
          let code;
          do { code = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(code));
          rooms.set(code, { host: ws, client: null });
          ws.roomCode = code;
          ws.role = "host";
          ws.send(JSON.stringify({ type: "HOSTED", code }));
        } 
        else if (msg.type === "JOIN") {
          const room = rooms.get(String(msg.code));
          if (!room || room.client) {
            ws.send(JSON.stringify({ type: "NAH" }));
          } else {
            room.client = ws;
            ws.roomCode = String(msg.code);
            ws.role = "client";
            ws.send(JSON.stringify({ type: "JOINED" }));
          }
        }
      } catch (e) {}
      return;
    }

    const room = rooms.get(ws.roomCode);
    if (!room) return;
    const target = ws.role === "host" ? room.client : room.host;
    if (target && target.readyState === WebSocket.OPEN) {
      target.send(data, { binary: true });
    }
  });

  ws.on("close", () => {
    const room = rooms.get(ws.roomCode);
    if (!room) return;
    const other = ws.role === "host" ? room.client : room.host;
    if (other && other.readyState === WebSocket.OPEN) {
      other.send(JSON.stringify({ type: "LEFT" }));
    }
    rooms.delete(ws.roomCode);
  });
});
