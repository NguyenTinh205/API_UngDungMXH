const app = require("./src/app");
const { initSocket } = require("./src/socket/index.js");

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

initSocket(server);

console.log("Server đã khởi động với Socket.IO");
