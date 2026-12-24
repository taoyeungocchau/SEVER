const WebSocket = require("ws");
const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });
const rooms = new Map();

console.log("Server starting on port " + PORT);

wss.on("connection", (ws) => {
  console.log("New client connected!");
  ws.roomCode = null;
  ws.role = null;

  ws.on("message", (data, isBinary) => {
    const rawStr = Buffer.from(data).toString("utf8").replace(/\0/g, "").trim();
    
    if (rawStr.startsWith("{")) {
      try {
        const msg = JSON.parse(rawStr);
        if (msg.type === "HOST") {
          let code;
          do {
            code = String(Math.floor(1000 + Math.random() * 9000));
          } while (rooms.has(code));
          
          rooms.set(code, { host: ws, client: null });
          ws.roomCode = code;
          ws.role = "host";
          console.log("Room created: " + code);
          ws.send(JSON.stringify({ type: "HOSTED", code }));
        } 
        else if (msg.type === "JOIN") {
          const targetCode = String(msg.code || "").trim();
          const room = rooms.get(targetCode);
          if (!room || room.client) {
            console.log("Join failed for code: " + targetCode);
            ws.send(JSON.stringify({ type: "NAH" }));
          } else {
            room.client = ws;
            ws.roomCode = targetCode;
            ws.role = "client";
            console.log("Client joined room: " + targetCode);
            ws.send(JSON.stringify({ type: "JOINED" }));
          }
        }
      } catch (err) {
        console.log("JSON parse error:", err);
      }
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
    console.log("Client disconnected: " + ws.roomCode);
    const room = rooms.get(ws.roomCode);
    if (!room) return;
    const other = ws.role === "host" ? room.client : room.host;
    if (other && other.readyState === WebSocket.OPEN) {
      other.send(JSON.stringify({ type: "LEFT" }));
    }
    rooms.delete(ws.roomCode);
  });
});
