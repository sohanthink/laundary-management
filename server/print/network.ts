import "server-only";
import net from "node:net";

/** Sends raw ESC/POS bytes to a receipt printer on the shop network. */
export function sendToNetworkPrinter(host: string, port: number, data: Uint8Array) {
  return new Promise<void>((resolve, reject) => {
    const socket = net.connect({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("The printer did not answer. Check the IP address and that it is switched on."));
    }, 5000);

    socket.on("connect", () => {
      socket.write(Buffer.from(data), (error) => {
        if (error) {
          clearTimeout(timer);
          socket.destroy();
          reject(error);
          return;
        }
        socket.end();
      });
    });
    socket.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    socket.on("close", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}
