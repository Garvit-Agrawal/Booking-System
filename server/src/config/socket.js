import { Server } from 'socket.io';

let io;

export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    socket.on('join:show', (showId) => {
      if (showId) {
        socket.join(`show:${showId}`);
      }
    });

    socket.on('leave:show', (showId) => {
      if (showId) {
        socket.leave(`show:${showId}`);
      }
    });
  });

  return io;
}

export function emitShowSeatsUpdated(showId) {
  if (!io || !showId) return;
  io.to(`show:${showId}`).emit('seats:updated', { showId });
}
