import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Send, X, User, Shield, Clock, Check, CheckCheck } from "lucide-react";
import { db, auth } from "@/integrations/firebase/client";
import { ref as dbRef, onValue, push, update } from 'firebase/database';
import { onAuthStateChanged } from 'firebase/auth';
import { toast } from "sonner";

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

export function MessagingSystem({ isAdmin = false }: { isAdmin?: boolean }) {
  const [uid, setUid] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const ADMIN_ID = "admin";

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUid(user?.uid ?? null);
      setUserName(user?.displayName || user?.email || null);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!uid) return;

    const chatId = isAdmin ? `chats/${uid}` : `chats/${ADMIN_ID}_${uid}`;
    const messagesRef = dbRef(db, chatId);
    
    const unsubscribe = onValue(messagesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const messagesArray = Object.entries(data).map(([key, value]) => ({
          id: key,
          ...(value as any),
        })).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        
        setMessages(messagesArray);
        
        // Count unread messages
        const unread = messagesArray.filter((m: Message) => 
          !m.read && m.sender_id !== uid
        ).length;
        setUnreadCount(unread);
      } else {
        setMessages([]);
        setUnreadCount(0);
      }
    });

    return () => unsubscribe();
  }, [uid, isAdmin]);

  const sendMessage = async () => {
    if (!uid || !newMessage.trim()) return;

    const chatId = isAdmin ? `chats/${uid}` : `chats/${ADMIN_ID}_${uid}`;
    const recipientId = isAdmin ? uid : ADMIN_ID;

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

  const markAsRead = async () => {
    if (!uid || !isAdmin) return;

    const chatId = `chats/${uid}`;
    const messagesRef = dbRef(db, chatId);
    
    try {
      const updates: Record<string, any> = {};
      messages.forEach((msg: Message) => {
        if (!msg.read && msg.sender_id !== uid) {
          updates[`${chatId}/${msg.id}/read`] = true;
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
    if (isOpen && isAdmin) {
      markAsRead();
    }
  }, [isOpen, isAdmin, messages]);

  if (!uid) return null;

  return (
    <>
      {/* Chat Button */}
      <Button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed bottom-6 ${isAdmin ? 'left-6' : 'right-6'} z-50 rounded-full h-14 w-14 shadow-lg transition-all ${
          isOpen ? 'bg-destructive hover:bg-destructive/90' : 'bg-primary hover:bg-primary/90'
        }`}
        size="icon"
      >
        <div className="relative">
          <MessageCircle className="h-6 w-6" />
          {unreadCount > 0 && !isOpen && (
            <Badge className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 bg-red-500 text-white text-[10px]">
              {unreadCount}
            </Badge>
          )}
        </div>
      </Button>

      {/* Chat Window */}
      {isOpen && (
        <div className={`fixed bottom-24 ${isAdmin ? 'left-6' : 'right-6'} w-80 md:w-96 bg-card border border-border rounded-xl shadow-2xl z-50 flex flex-col max-h-[500px]`}>
          {/* Header */}
          <div className="p-4 border-b border-border bg-gradient-to-r from-primary/10 to-gold/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`h-8 w-8 rounded-full flex items-center justify-center ${isAdmin ? 'bg-gold/20' : 'bg-primary/20'}`}>
                  {isAdmin ? <Shield className="h-4 w-4 text-gold" /> : <User className="h-4 w-4 text-primary" />}
                </div>
                <div>
                  <div className="font-semibold text-foreground text-sm">
                    {isAdmin ? "User Chat" : "Admin Support"}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {isAdmin ? "Direct messaging with user" : "Get help from admin"}
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(false)}
                className="h-6 w-6"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 smooth-scroll">
            {messages.length === 0 ? (
              <div className="text-center text-muted-foreground text-sm py-8">
                <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No messages yet</p>
                <p className="text-xs mt-1">Start a conversation</p>
              </div>
            ) : (
              messages.map((msg) => {
                const isOwn = msg.sender_id === uid;
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className="max-w-[80%]">
                      <div
                        className={`rounded-lg px-3 py-2 text-sm ${
                          isOwn
                            ? 'bg-primary text-primary-foreground'
                            : msg.is_admin
                            ? 'bg-gold/20 text-foreground border border-gold/30'
                            : 'bg-secondary text-secondary-foreground'
                        }`}
                      >
                        <div className="flex items-center gap-1 mb-1">
                          {msg.is_admin && !isOwn && <Shield className="h-3 w-3 text-gold" />}
                          <span className="text-xs font-medium opacity-80">
                            {msg.sender_name}
                          </span>
                        </div>
                        <div className="whitespace-pre-line">{msg.message}</div>
                      </div>
                      <div className="flex items-center gap-1 mt-1 text-[10px] text-muted-foreground">
                        <Clock className="h-2.5 w-2.5" />
                        {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {msg.read && isOwn && <CheckCheck className="h-2.5 w-2.5 text-success" />}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Input */}
          <div className="p-4 border-t border-border">
            <div className="flex gap-2">
              <Textarea
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), sendMessage())}
                placeholder="Type your message..."
                className="flex-1 text-sm min-h-[60px] max-h-[120px] resize-none border-primary/30 focus:border-primary"
                rows={1}
              />
              <Button
                size="icon"
                onClick={sendMessage}
                disabled={!newMessage.trim()}
                className="bg-primary hover:bg-primary/90 h-10 w-10"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <div className="text-[10px] text-muted-foreground mt-2">
              Press Enter to send, Shift+Enter for new line
            </div>
          </div>
        </div>
      )}
    </>
  );
}
