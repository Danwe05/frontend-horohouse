'use client';

import { COOKIE_AUTH } from '@/lib/authMode';
import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { apiClient } from '@/lib/api';

interface Attachment {
    url: string;
    publicId: string;
    filename: string;
    size: number;
    mimeType: string;
}

interface PropertyReference {
    propertyId: string;
    title: string;
    price: number;
    image: string;
    address: string;
    city: string;
}

export interface Message {
    _id: string;
    conversationId: string;
    senderId: {
        _id: string;
        name: string;
        profilePicture?: string;
    };
    recipientId: string;
    type: string;
    content?: string;
    status: string;
    createdAt: string;
    readAt?: string;
    deliveredAt?: string;
    attachments?: Attachment[];
    propertyReference?: PropertyReference;
    isEdited?: boolean;
    editedAt?: string;
    isDeleted?: boolean;
    deletedAt?: string;
    // FIX: tempId for optimistic message replacement
    tempId?: string;
}

export interface Conversation {
    _id: string;
    participants: Array<{
        userId: {
            _id: string;
            name: string;
            email?: string;
            profilePicture?: string;
        };
        unreadCount: number;
    }>;
    propertyId?: {
        _id: string;
        title: string;
        images: Array<{ url: string }>;
        price: number;
    };
    lastMessage?: {
        content: string;
        createdAt: string;
        type?: string;
        senderId?: any;
    };
    unreadCount?: number;
    otherUser?: any;
    archivedBy?: string[];
    isArchived?: boolean;
    createdAt?: string;
    updatedAt?: string;
}


interface ChatContextType {
    socket: Socket | null;
    conversations: Conversation[];
    /** 'loading' until the first answer */
    listState: 'loading' | 'failed' | 'ok';
    activeConversation: Conversation | null;
    messages: Message[];
    messagesState: 'loading' | 'failed' | 'ok';
    isConnected: boolean;
    unreadCount: number;
    typingUsers: Set<string>;
    onlineUsers: Set<string>;
    setActiveConversation: (conversation: Conversation | null) => void;
    /** retryId: a message that failed, sent again */
    sendMessage: (conversationId: string, content: string, retryId?: string) => Promise<void>;
    sendFiles: (conversationId: string, files: File[], content?: string) => Promise<void>;
    deleteConversation: (conversationId: string) => Promise<void>;
    markAsRead: (conversationId: string, messageIds: string[]) => void;
    startTyping: (conversationId: string) => void;
    stopTyping: (conversationId: string) => void;
    loadConversations: () => Promise<void>;
    loadMessages: (conversationId: string) => Promise<void>;
    createConversation: (participantId: string, propertyId?: string, initialMessage?: string) => Promise<Conversation>;
}

export const ChatContext = createContext<ChatContextType | undefined>(undefined);

export const useChatContext = () => {
    const context = useContext(ChatContext);
    if (!context) {
        throw new Error('useChatContext must be used within ChatProvider');
    }
    return context;
};

interface ChatProviderProps {
    children: React.ReactNode;
    /** Empty with cookie sessions: the handshake carries the httpOnly cookie */
    token: string;
    apiUrl: string;
    currentUser?: { id?: string; _id?: string; name?: string; profilePicture?: string } | null;
}

export const senderOf = (m: any): string => String((m?.senderId && typeof m.senderId === 'object' ? m.senderId._id : m?.senderId) ?? '');

export const ChatProvider: React.FC<ChatProviderProps> = ({ children, token, apiUrl, currentUser }) => {
    const [socket, setSocket] = useState<Socket | null>(null);
    const [conversations, setConversations] = useState<Conversation[]>([]);
    const [listState, setListState] = useState<'loading' | 'failed' | 'ok'>('loading');
    const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
    const [messages, setMessages] = useState<Message[]>([]);
    const [messagesState, setMessagesState] = useState<'loading' | 'failed' | 'ok'>('ok');
    const [isConnected, setIsConnected] = useState(false);
    const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
    const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());

    // What the socket's handlers read, always current
    const meRef = useRef('');
    meRef.current = String(currentUser?.id ?? currentUser?._id ?? '');
    const userRef = useRef(currentUser);
    userRef.current = currentUser;
    const activeId = activeConversation?._id ?? null;
    const activeIdRef = useRef<string | null>(null);
    activeIdRef.current = activeId;
    const knownRef = useRef<Set<string>>(new Set());
    knownRef.current = new Set(conversations.map((c) => c._id));

    const loadConversations = useCallback(async () => {
        try {
            const data = await apiClient.getConversations({ limit: 50, includeArchived: true });
            setConversations(data.conversations || []);
            setListState('ok');
        } catch {
            setListState((s) => (s === 'ok' ? s : 'failed'));
        }
    }, []);

    useEffect(() => { void loadConversations(); }, [token, loadConversations]);

    const unreadCount = conversations.reduce((n, c) => n + (c.unreadCount || 0), 0);

    /** Newest message of a conversation: the line in the list, and the conversation goes first */
    const touch = useCallback((id: string, message: any, unread: boolean) => {
        setConversations((prev) => {
            const c = prev.find((x) => x._id === id);
            if (!c) return prev;
            const next = {
                ...c,
                lastMessage: { content: message.content || '', createdAt: message.createdAt, type: message.type, senderId: message.senderId },
                unreadCount: unread ? (c.unreadCount || 0) + 1 : c.unreadCount,
            };
            return [next, ...prev.filter((x) => x._id !== id)];
        });
    }, []);

    /** The server's copy takes the place of the one shown while sending */
    const settle = useCallback((message: Message, tempId?: string) => {
        if (String(message.conversationId) !== activeIdRef.current) return;
        setMessages((prev) => {
            const at = tempId ? prev.findIndex((m) => m._id === tempId) : -1;
            if (prev.some((m) => m._id === message._id)) return tempId ? prev.filter((m) => m._id !== tempId) : prev;
            if (at < 0) return [...prev, message];
            const next = [...prev];
            next[at] = message;
            return next;
        });
    }, []);

    useEffect(() => {
        const base = apiUrl.replace(/\/api\/v1\/?$/, '').replace(/\/api\/?$/, '').replace(/\/$/, '');
        const s = io(`${base}/chat`, {
            auth: token ? { token } : {},
            withCredentials: COOKIE_AUTH,
            transports: ['websocket', 'polling'],
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            reconnectionAttempts: 10,
            timeout: 20000,
        });
        let again: ReturnType<typeof setTimeout> | undefined;

        s.on('connect', () => {
            setIsConnected(true);
            // After a cut, listen to the open conversation again
            if (activeIdRef.current) s.emit('conversation:join', { conversationId: activeIdRef.current });
        });
        s.on('disconnect', (reason) => {
            setIsConnected(false);
            if (reason === 'io server disconnect') again = setTimeout(() => { if (!s.connected) s.connect(); }, 2000);
        });
        s.on('connect_error', () => setIsConnected(false));
        s.on('unauthorized', () => setIsConnected(false));

        // Sent to whoever has the conversation open
        s.on('message:new', ({ message }: { message: Message }) => {
            const id = String(message.conversationId);
            if (id !== activeIdRef.current) return;
            const mine = senderOf(message) === meRef.current;
            settle(message);
            touch(id, message, false);
            if (!mine) playNotificationSound();
        });
        // Sent to everyone else in the conversation, wherever they are
        s.on('inbox:message', ({ conversationId, message }: { conversationId: string; message: Message }) => {
            if (conversationId === activeIdRef.current) return;
            if (knownRef.current.has(conversationId)) touch(conversationId, message, true);
            else void loadConversations();
            playNotificationSound();
        });
        s.on('message:sent', ({ message }: { message: Message & { tempId?: string } }) => {
            settle(message, message.tempId);
            touch(String(message.conversationId), message, false);
        });
        s.on('message:updated', ({ message }: { message: Message }) => setMessages((prev) => prev.map((m) => (m._id === message._id ? { ...m, ...message, senderId: m.senderId } : m))));
        s.on('message:deleted', (d: any) => { const id = String(d?.messageId ?? d?.message?._id ?? ''); setMessages((prev) => prev.filter((m) => m._id !== id)); });
        s.on('conversation:deleted', ({ conversationId }: { conversationId: string }) => {
            setConversations((prev) => prev.filter((c) => c._id !== conversationId));
            setActiveConversation((c) => (c?._id === conversationId ? null : c));
        });
        s.on('typing:start', (d: { conversationId: string; userId: string }) => {
            if (activeIdRef.current === d.conversationId) setTypingUsers((prev) => new Set(prev).add(d.userId));
        });
        s.on('typing:stop', (d: { userId: string }) => setTypingUsers((prev) => { const n = new Set(prev); n.delete(d.userId); return n; }));
        s.on('messages:read', (d: { messageIds: string[] }) => setMessages((prev) => prev.map((m) => (d.messageIds?.includes(m._id) ? { ...m, status: 'read' } : m))));
        s.on('user:status', (d: { userId: string; status: string }) => setOnlineUsers((prev) => {
            const n = new Set(prev);
            if (d.status === 'online') n.add(d.userId); else n.delete(d.userId);
            return n;
        }));

        setSocket(s);
        return () => { if (again) clearTimeout(again); s.close(); };
    }, [token, apiUrl, settle, touch, loadConversations]);

    const loadMessages = useCallback(async (conversationId: string) => {
        setMessagesState('loading');
        try {
            const data = await apiClient.getMessages(conversationId);
            // Another conversation was opened meanwhile
            if (activeIdRef.current !== conversationId) return;
            setMessages(data.messages || []);
            setMessagesState('ok');
        } catch {
            if (activeIdRef.current === conversationId) setMessagesState('failed');
        }
    }, []);

    // Open one conversation at a time: leaving it lets its messages be announced again
    useEffect(() => {
        setMessages([]);
        setTypingUsers(new Set());
        if (activeId) void loadMessages(activeId);
    }, [activeId, loadMessages]);
    useEffect(() => {
        if (!socket || !activeId) return;
        if (socket.connected) socket.emit('conversation:join', { conversationId: activeId });
        return () => { if (socket.connected) socket.emit('conversation:leave', { conversationId: activeId }); };
    }, [socket, activeId]);

    const createConversation = useCallback(async (participantId: string, propertyId?: string, initialMessage?: string): Promise<Conversation> => {
        try {
            const conversation = await apiClient.createConversation({ participantId, propertyId, initialMessage });
            setConversations((prev) => (prev.some((c) => c._id === conversation._id) ? prev : [conversation, ...prev]));
            setActiveConversation(conversation);
            return conversation;
        } catch (error: any) {
            throw new Error(error.response?.data?.message || error.message || 'Failed to create conversation');
        }
    }, []);

    const sendMessage = useCallback(async (conversationId: string, content: string, retryId?: string) => {
        const tempId = `temp_${Date.now()}_${Math.random()}`;
        const u = userRef.current;
        const pending: Message = {
            _id: tempId, tempId, conversationId, recipientId: '', type: 'text', content, status: 'sending', createdAt: new Date().toISOString(),
            senderId: { _id: meRef.current, name: u?.name || '', profilePicture: u?.profilePicture },
        };
        setMessages((prev) => [...prev.filter((m) => m._id !== retryId), pending]);
        try {
            if (socket?.connected) {
                const r: any = await socket.timeout(15000).emitWithAck('message:send', { conversationId, content, type: 'text', tempId });
                if (r?.success === false) throw new Error(r.error);
                if (r?.message) settle(r.message, tempId);
            } else {
                // No live connection: an ordinary request still gets there
                const message = await apiClient.sendMessage({ conversationId, content, type: 'text' });
                settle(message, tempId);
                touch(conversationId, message, false);
            }
            playSentSound();
        } catch (e: any) {
            setMessages((prev) => prev.map((m) => (m._id === tempId ? { ...m, status: 'failed' } : m)));
            throw e;
        }
    }, [socket, settle, touch]);

    const sendFiles = useCallback(async (conversationId: string, files: File[], content?: string) => {
        const message = await apiClient.sendMessageWithAttachments({ conversationId, content }, files);
        settle(message);
        touch(conversationId, message, false);
    }, [settle, touch]);

    const deleteConversation = useCallback(async (conversationId: string) => {
        await apiClient.deleteConversation(conversationId);
        setConversations((prev) => prev.filter((c) => c._id !== conversationId));
        setActiveConversation((c) => (c?._id === conversationId ? null : c));
    }, []);

    const markAsRead = useCallback((conversationId: string, messageIds: string[]) => {
        if (socket?.connected) socket.emit('messages:read', { conversationId, messageIds });
        else apiClient.markMessagesAsRead({ conversationId, messageIds }).catch(() => undefined);
        setMessages((prev) => prev.map((m) => (messageIds.includes(m._id) ? { ...m, status: 'read' } : m)));
        setConversations((prev) => prev.map((c) => (c._id === conversationId ? { ...c, unreadCount: 0 } : c)));
    }, [socket]);

    const startTyping = useCallback((conversationId: string) => { if (socket?.connected) socket.emit('typing:start', { conversationId, isTyping: true }); }, [socket]);
    const stopTyping = useCallback((conversationId: string) => { if (socket?.connected) socket.emit('typing:stop', { conversationId, isTyping: false }); }, [socket]);

    return (
        <ChatContext.Provider value={{
            socket, conversations, listState, activeConversation, messages, messagesState, isConnected, unreadCount, typingUsers, onlineUsers,
            setActiveConversation, sendMessage, sendFiles, deleteConversation, markAsRead, startTyping, stopTyping, loadConversations, loadMessages, createConversation,
        }}>
            {children}
        </ChatContext.Provider>
    );
};

const playSound = (src: string, volume = 0.3) => {
    try {
        const audio = new Audio(src);
        audio.volume = volume;
        // Browsers refuse sound before the first click on the page
        audio.play().catch(() => undefined);
    } catch { /* no sound here */ }
};

const playNotificationSound = () => playSound('/sounds/notification.mp3');
const playSentSound = () => playSound('/sounds/sent.wav');
export const playRingtone = () => playSound('/sounds/ringtone.mp3', 0.5);
