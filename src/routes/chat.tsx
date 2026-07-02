import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { db, auth } from "@/integrations/firebase/client";
import { ref as dbRef, onValue, push, update, remove } from 'firebase/database';
import { onAuthStateChanged } from 'firebase/auth';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Send, User, Shield, Clock, CheckCheck, ArrowLeft, Search, Filter, MoreVertical, Phone, Mail, Trash2, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/chat")({
  head: () => ({ meta: [{ title: "Direct Chat — NagarSeva" }, { name: "description", content: "Direct messaging with admin support" }] }),
  component: ChatPage,
});

interface Message {
  id: string;
  sender_id: string;
  sender_name: string;
  recipient_id: string;
  message: string;
  created_at: string;
  read: boolean;
  is_admin: boolean;
}

interface Conversation {
  userId: string;
  userName: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  hasNewMessage?: boolean;
}

function ChatPage() {
  const [uid, setUid] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isMuted, setIsMuted] = useState(false);
  const [highlightedConversation, setHighlightedConversation] = useState<string | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [otherUserTyping, setOtherUserTyping] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousMessagesRef = useRef<Message[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const ADMIN_ID = "admin";

  // Helper function to format date safely
  const formatMessageTime = (dateString: string | undefined | null) => {
    if (!dateString) return 'Just now';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Just now';
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Just now';
    }
  };

  // Create notification sound
  useEffect(() => {
    audioRef.current = new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU');
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const playNotificationSound = () => {
    if (!isMuted && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(err => console.log('Audio play failed:', err));
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUid(user?.uid ?? null);
      setUserName(user?.displayName || user?.email || null);
      // Check if user is admin (you can modify this logic based on your auth system)
      setIsAdmin(user?.email === "sonudrg9621@gmail.com");
    });
    return () => unsubscribe();
  }, []);

  // Fetch conversations (for admin only)
  useEffect(() => {
    if (!isAdmin || !uid) return;

    const chatsRef = dbRef(db, "chats");
    const unsubscribe = onValue(chatsRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const convs: Conversation[] = [];
        Object.entries(data).forEach(([chatId, chatData]: [string, any]) => {
          const messages = Object.entries(chatData).map(([key, value]) => ({
            id: key,
            ...(value as any),
          })).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

          if (messages.length > 0) {
            const lastMsg = messages[0];
            const unreadCount = messages.filter((m: Message) => !m.read && !m.is_admin).length;
            
            // Get the actual user name from the first non-admin message
            const userMsg = messages.find((m: Message) => !m.is_admin);
            const userName = userMsg?.sender_name || lastMsg.sender_name || "Unknown User";
            
            convs.push({
              userId: chatId,
              userName: userName,
              lastMessage: lastMsg.message,
              lastMessageTime: lastMsg.created_at,
              unreadCount,
            });
          }
        });
        
        setConversations(convs.sort((a, b) => 
          new Date(b.lastMessageTime).getTime() - new Date(a.lastMessageTime).getTime()
        ));
      } else {
        setConversations([]);
      }
    }, (error) => {
      console.error("Error fetching conversations:", error);
    });

    return () => unsubscribe();
  }, [isAdmin, uid]);

  // Fetch messages for selected conversation
  useEffect(() => {
    if (!uid) return;

    const chatId = isAdmin && selectedConversation 
      ? selectedConversation 
      : `chats/${ADMIN_ID}_${uid}`;
    
    const messagesRef = dbRef(db, chatId);
    
    const unsubscribe = onValue(messagesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const messagesArray = Object.entries(data).map(([key, value]) => ({
          id: key,
          ...(value as any),
        })).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        
        // Check for new messages and play sound
        if (previousMessagesRef.current.length > 0 && messagesArray.length > previousMessagesRef.current.length) {
          const newMessage = messagesArray[messagesArray.length - 1];
          // Only play sound if message is from other user
          if (newMessage.sender_id !== uid) {
            playNotificationSound();
            // Highlight the conversation
            if (isAdmin) {
              setHighlightedConversation(selectedConversation);
              setTimeout(() => setHighlightedConversation(null), 3000);
            }
          }
        }
        
        previousMessagesRef.current = messagesArray;
        setMessages(messagesArray);
      } else {
        setMessages([]);
      }
    });

    return () => unsubscribe();
  }, [uid, isAdmin, selectedConversation, isMuted]);

  // Handle typing indicator
  const handleTyping = () => {
    if (!isTyping && uid) {
      setIsTyping(true);
      // Send typing status to Firebase
      const chatId = isAdmin && selectedConversation 
        ? selectedConversation 
        : `chats/${ADMIN_ID}_${uid}`;
      const typingData: Record<string, any> = {};
      typingData[uid] = { timestamp: Date.now() };
      update(dbRef(db, `${chatId}/typing`), typingData);
    }
    
    // Clear previous timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    
    // Set new timeout to clear typing status
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      if (uid) {
        const chatId = isAdmin && selectedConversation 
          ? selectedConversation 
          : `chats/${ADMIN_ID}_${uid}`;
        const typingData: Record<string, any> = {};
        typingData[uid] = null;
        update(dbRef(db, `${chatId}/typing`), typingData);
      }
    }, 2000);
  };

  // Listen for typing status
  useEffect(() => {
    if (!uid) return;

    const chatId = isAdmin && selectedConversation 
      ? selectedConversation 
      : `chats/${ADMIN_ID}_${uid}`;
    
    const typingRef = dbRef(db, `${chatId}/typing`);
    
    const unsubscribe = onValue(typingRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const otherUserId: string = isAdmin ? (selectedConversation || ADMIN_ID) : ADMIN_ID;
        const typingStatus = data[otherUserId];
        
        // Check if typing status is recent (within last 3 seconds)
        if (typingStatus && typingStatus.timestamp && Date.now() - typingStatus.timestamp < 3000) {
          setOtherUserTyping(true);
        } else {
          setOtherUserTyping(false);
        }
      } else {
        setOtherUserTyping(false);
      }
    });

    return () => unsubscribe();
  }, [uid, isAdmin, selectedConversation]);

  const deleteMessage = async (messageId: string) => {
    if (!confirm("Are you sure you want to delete this message?")) return;
    
    try {
      const chatId = isAdmin && selectedConversation 
        ? selectedConversation 
        : `chats/${ADMIN_ID}_${uid}`;
      await remove(dbRef(db, `${chatId}/${messageId}`));
      toast.success("Message deleted");
    } catch (error) {
      toast.error("Failed to delete message");
    }
  };

  const sendMessage = async () => {
    if (!uid || !newMessage.trim()) return;

    const chatId = isAdmin && selectedConversation 
      ? selectedConversation 
      : `chats/${ADMIN_ID}_${uid}`;
    
    const recipientId = isAdmin ? selectedConversation : ADMIN_ID;

    try {
      await push(dbRef(db, chatId), {
        sender_id: uid,
        sender_name: userName || "User",
        recipient_id: recipientId,
        message: newMessage.trim(),
        created_at: new Date().toISOString(),
        read: false,
        is_admin: isAdmin,
      });
      
      setNewMessage("");
      toast.success("Message sent!");
    } catch (error) {
      toast.error("Failed to send message");
    }
  };

  const deleteConversation = async (conversationId: string) => {
    if (!confirm("Are you sure you want to delete this conversation?")) return;
    
    try {
      await remove(dbRef(db, `chats/${conversationId}`));
      if (selectedConversation === conversationId) {
        setSelectedConversation(null);
        setMessages([]);
      }
      toast.success("Conversation deleted");
    } catch (error) {
      toast.error("Failed to delete conversation");
    }
  };

  const markAsRead = async () => {
    if (!isAdmin || !selectedConversation) return;

    const chatId = selectedConversation;
    
    try {
      const updates: Record<string, any> = {};
      messages.forEach((msg: Message) => {
        if (!msg.read && !msg.is_admin) {
          updates[`chats/${chatId}/${msg.id}/read`] = true;
        }
      });
      
      if (Object.keys(updates).length > 0) {
        await update(dbRef(db), updates);
      }
    } catch (error) {
      console.error("Failed to mark as read:", error);
    }
  };

  useEffect(() => {
    if (selectedConversation && isAdmin) {
      markAsRead();
    }
  }, [selectedConversation, isAdmin, messages]);

  const filteredConversations = conversations.filter(conv =>
    conv.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.lastMessage.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!uid) {
    return (
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="text-center py-20">
          <MessageCircle className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
          <h1 className="text-2xl font-semibold mb-2">Login Required</h1>
          <p className="text-muted-foreground mb-6">Please sign in to access the chat system.</p>
          <Button asChild>
            <Link to="/login">Sign In</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-background flex flex-col h-screen">
      {/* Chat Header */}
      <div className="bg-gradient-to-r from-primary to-primary/90 px-4 py-3 shadow-lg border-b border-primary/20 shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild className="h-9 w-9 text-primary-foreground hover:bg-primary-foreground/10">
            <Link to="/">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div className="flex-1">
            <h1 className="font-semibold text-primary-foreground text-base">
              {isAdmin ? "Admin Support" : "Admin Chat"}
            </h1>
            <div className="flex items-center gap-1.5 text-primary-foreground/70 text-xs">
              <div className="h-2 w-2 rounded-full bg-success" />
              {isAdmin ? "Online" : "Admin Support Team"}
            </div>
          </div>
          {isAdmin && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsMuted(!isMuted)}
              className="h-9 w-9 text-primary-foreground hover:bg-primary-foreground/10"
              title={isMuted ? "Unmute notifications" : "Mute notifications"}
            >
              {isMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Conversations List (Admin Only) */}
        {isAdmin && (
          <div className="w-full sm:w-80 lg:w-96 border-r border-border bg-card flex flex-col shrink-0">
            <div className="p-3 border-b border-border bg-muted/30">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search conversations..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 text-sm bg-background"
                />
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto">
              {filteredConversations.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground text-sm">
                  No conversations yet
                </div>
              ) : (
                filteredConversations.map((conv) => (
                  <div
                    key={conv.userId}
                    className={`border-b border-border hover:bg-muted/50 transition cursor-pointer ${
                      selectedConversation === conv.userId ? 'bg-primary/10 border-l-4 border-l-primary' : ''
                    } ${
                      highlightedConversation === conv.userId ? 'bg-gold/20 border-l-4 border-l-gold animate-pulse' : ''
                    } ${conv.unreadCount > 0 ? 'bg-primary/5' : ''}`}
                    onClick={() => setSelectedConversation(conv.userId)}
                  >
                    <div className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center text-primary-foreground font-semibold text-sm">
                              {(conv.userName || "U")[0].toUpperCase()}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <span className={`font-medium text-foreground text-sm truncate ${conv.unreadCount > 0 ? 'text-primary' : ''}`}>
                                  {conv.userName}
                                </span>
                                <span className="text-[10px] text-muted-foreground shrink-0 ml-2">
                                  {new Date(conv.lastMessageTime).toLocaleDateString()}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                {conv.lastMessage}
                              </p>
                            </div>
                          </div>
                        </div>
                        {conv.unreadCount > 0 && (
                          <Badge className="bg-primary text-primary-foreground text-xs h-5 min-w-[20px] flex items-center justify-center shrink-0">
                            {conv.unreadCount}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Chat Window */}
        <div className={`${isAdmin ? 'flex-1' : 'w-full'} bg-background flex flex-col h-full`}>
          {/* Chat Header */}
          <div className="px-4 py-3 border-b border-border bg-card shadow-sm shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`h-10 w-10 rounded-full flex items-center justify-center ${
                  isAdmin ? 'bg-gradient-to-br from-gold to-gold/70' : 'bg-gradient-to-br from-primary to-primary/70'
                }`}>
                  {isAdmin ? (
                    selectedConversation ? (
                      <span className="text-gold-foreground font-semibold text-sm">
                        {(conversations.find(c => c.userId === selectedConversation)?.userName || "U")[0].toUpperCase()}
                      </span>
                    ) : <Shield className="h-5 w-5 text-gold-foreground" />
                  ) : <Shield className="h-5 w-5 text-primary-foreground" />}
                </div>
                <div>
                  <div className="font-semibold text-foreground text-sm">
                    {isAdmin 
                      ? (selectedConversation 
                          ? conversations.find(c => c.userId === selectedConversation)?.userName || "User"
                          : "Select a conversation")
                      : "Admin Support"
                    }
                  </div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <div className="h-2 w-2 rounded-full bg-success" />
                    {isAdmin ? "Online" : "Available"}
                  </div>
                </div>
              </div>
              {isAdmin && selectedConversation && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteConversation(selectedConversation)}
                  className="h-8 w-8 text-destructive hover:bg-destructive/10"
                  title="Delete conversation"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gradient-to-b from-background to-secondary/5">
            {otherUserTyping && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground px-2">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <div className="w-2 h-2 bg-primary rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span>{isAdmin ? "User is typing..." : "Admin is typing..."}</span>
              </div>
            )}
            {messages.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <MessageCircle className="h-16 w-16 mx-auto mb-4 opacity-30" />
                <p className="text-sm font-medium">No messages yet</p>
                <p className="text-xs mt-1">Start a conversation</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isOwn = msg.sender_id === uid;
                const canDelete = isOwn || isAdmin;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className="max-w-[80%] sm:max-w-[70%]">
                      <div className="flex items-center gap-2 mb-1">
                        {!isOwn && (
                          <div className="h-6 w-6 rounded-full bg-gradient-to-br from-secondary to-secondary/70 flex items-center justify-center text-secondary-foreground font-semibold text-[10px]">
                            {(msg.sender_name || "U")[0].toUpperCase()}
                          </div>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {!isOwn ? msg.sender_name : "You"}
                        </span>
                        {msg.is_admin && !isOwn && (
                          <Badge variant="outline" className="text-[10px] border-gold/30 text-gold h-4">
                            <Shield className="h-2 w-2 mr-1" />
                            Admin
                          </Badge>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => deleteMessage(msg.id)}
                            className="h-5 w-5 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                            title="Delete message"
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}
                      </div>
                      <div
                        className={`rounded-2xl px-4 py-2.5 text-sm ${
                          isOwn
                            ? 'bg-gradient-to-br from-primary to-primary/90 text-primary-foreground shadow-md rounded-br-md'
                            : msg.is_admin
                            ? 'bg-gradient-to-br from-gold/20 to-gold/10 text-foreground border border-gold/30 rounded-bl-md'
                            : 'bg-gradient-to-br from-secondary to-secondary/80 text-secondary-foreground border border-border/50 rounded-bl-md'
                        }`}
                      >
                        <div className="whitespace-pre-line leading-relaxed">{msg.message}</div>
                      </div>
                      <div className="flex items-center gap-1 mt-1 text-[10px] text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {formatMessageTime(msg.created_at)}
                        {msg.read && isOwn && <CheckCheck className="h-3 w-3 text-success" />}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Input */}
          <div className="p-4 border-t border-border bg-card shadow-sm shrink-0">
            <div className="flex gap-2 items-end">
              <div className="flex-1">
                <Textarea
                  value={newMessage}
                  onChange={(e) => { setNewMessage(e.target.value); handleTyping(); }}
                  onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendMessage())}
                  placeholder={isAdmin && !selectedConversation ? "Select a conversation to start messaging" : "Type a message..."}
                  disabled={isAdmin && !selectedConversation}
                  className="text-sm min-h-[44px] max-h-[120px] resize-none border-border focus:border-primary bg-background"
                  rows={1}
                />
              </div>
              <Button
                size="icon"
                onClick={sendMessage}
                disabled={!newMessage.trim() || (isAdmin && !selectedConversation)}
                className="bg-primary hover:bg-primary/90 h-11 w-11 shadow-md shrink-0"
              >
                <Send className="h-5 w-5" />
              </Button>
            </div>
            <div className="text-[10px] text-muted-foreground mt-2 text-center">
              Press Enter to send, Shift+Enter for new line
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
