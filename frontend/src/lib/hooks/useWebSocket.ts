import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

const WEBSOCKET_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:8000';

export const useWebSocket = () => {
  const socketRef = useRef<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socketInstance = io(WEBSOCKET_URL, {
      path: '/ws/socket.io',
      transports: ['websocket'],
      autoConnect: true,
    });

    socketRef.current = socketInstance;

    socketInstance.on('connect', () => {
      setIsConnected(true);
      console.log('WebSocket connected');
    });

    socketInstance.on('disconnect', () => {
      setIsConnected(false);
      console.log('WebSocket disconnected');
    });

    return () => {
      socketRef.current = null;
      socketInstance.disconnect();
    };
  }, []);

  return { socket: socketRef.current, isConnected };
};
