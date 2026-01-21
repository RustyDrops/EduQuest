import { io, Socket } from 'socket.io-client';

const URL = 'http://localhost:5050';

export interface PulseData {
    id: string;
    name: string;
    status: 'active' | 'idle' | 'offline';
    sentiment: 'engaged' | 'bored' | 'frustrated' | 'confused' | 'excited';
    topic: string;
}

export interface TeacherUpdate {
    students: any[];
}

export interface ChatMessage {
    fromId?: string;
    fromName?: string;
    from: string; // 'Teacher' or Name
    text: string;
    timestamp: number;
}

class SocketService {
    socket: Socket | null = null;

    connect() {
        if (this.socket) return;

        try {
            this.socket = io(URL, {
                transports: ['websocket'],
                upgrade: false,
                reconnectionAttempts: 3, // Limit attempts to avoid console spam
                timeout: 5000
            });

            this.socket.on('connect', () => {
                console.log('✅ Connected to Real-Time Server');
            });

            this.socket.on('connect_error', (err) => {
                // Silently handle connection errors to avoid red console spam if backend is missing
                console.warn('⚠️ Real-Time Server not available (Teacher Dashboard features disabled). Run python backend to enable.');
            });

            this.socket.on('disconnect', () => {
                console.log('❌ Disconnected from Real-Time Server');
            });
        } catch (e) {
            console.warn('Socket init failed', e);
        }
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
    }

    // STUDNET METHODS
    emitPulse(data: PulseData) {
        if (this.socket) {
            this.socket.emit('student_pulse', data);
        }
    }

    onIncomingCall(callback: (data: { from: string }) => void) {
        this.socket?.on('incoming_call', callback);
    }

    respondToCall(accepted: boolean) {
        this.socket?.emit('call_response', { accepted });
    }

    // TEACHER METHODS
    joinTeacherRoom() {
        this.socket?.emit('join_teacher');
    }

    onStudentUpdate(callback: (students: any[]) => void) {
        this.socket?.on('student_update', callback);
    }

    callStudent(targetStudentId: string) {
        this.socket?.emit('call_request', { targetStudentId });
    }

    onCallStatus(callback: (data: { studentId: string, accepted: boolean }) => void) {
        this.socket?.on('call_status', callback);
    }

    endChat(studentId: string) {
        this.socket?.emit('end_chat', { studentId });
    }

    // SHARED CHAT METHODS
    sendChatMessage(to: string, text: string) {
        // to: 'teacher' (if student sending) OR studentId (if teacher sending)
        this.socket?.emit('chat_message', { to, text });
    }

    onChatMessage(callback: (msg: ChatMessage) => void) {
        this.socket?.on('chat_message', callback);
    }

    onChatEnded(callback: () => void) {
        this.socket?.on('chat_ended', callback);
    }

    off(event: string) {
        this.socket?.off(event);
    }
}

export const socketService = new SocketService();
