import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, X, Send, Sparkles, Phone, MapPin, AlertCircle, Clock, Shield, FileText, HelpCircle, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { CATEGORIES } from "@/lib/civic";

interface Message {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  category?: 'general' | 'report' | 'contact' | 'status' | 'emergency';
}

export function AIAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      type: 'assistant',
      content: "👋 Namaste! I'm your NagarSeva assistant. I can help you with:\n\n📝 Reporting civic issues\n📞 Finding department contacts\n📊 Checking complaint status\n🚨 Emergency contacts\n📈 Resolution timeframes\n\nHow can I help you today?",
      timestamp: new Date(),
      category: 'general'
    }
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const getResponse = (query: string): { content: string; category: Message['category'] } => {
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes('report') || lowerQuery.includes('how to') || lowerQuery.includes('kaise') || lowerQuery.includes('submit')) {
      return {
        content: "📝 How to Report an Issue:\n\n1️⃣ Click 'Report' in the navigation\n2️⃣ Choose a category (pothole, garbage, streetlight, etc.)\n3️⃣ Add a photo and description\n4️⃣ Drop a pin on the map or auto-detect location\n5️⃣ Submit!\n\n💡 Pro tip: Use the AI Description Generator for auto-written descriptions!\n\nYour report will be automatically routed to the right department.",
        category: 'report'
      };
    }

    if (lowerQuery.includes('contact') || lowerQuery.includes('phone') || lowerQuery.includes('number') || lowerQuery.includes('call')) {
      const contactList = CATEGORIES.map(cat => 
        `${cat.label}: ${cat.contact} (Alt: ${cat.altContact}) - ${cat.department}`
      ).join('\n');
      
      return {
        content: `📞 Department Contact Numbers:\n\n${contactList}\n\n� These numbers are for reporting issues directly to departments.\n� You can also report issues through the app for automatic routing!`,
        category: 'contact'
      };
    }

    if (lowerQuery.includes('status') || lowerQuery.includes('check') || lowerQuery.includes('track') || lowerQuery.includes('my report')) {
      return {
        content: "📊 Check Complaint Status:\n\n1️⃣ Go to the 'Community' page\n2️⃣ Look for your report in the feed\n3️⃣ Status badges show:\n   ⚪ Reported (Yellow)\n   🔵 In Progress (Blue)\n   🟢 Resolved (Green)\n\n💬 You can also comment on your report to get updates from the community!\n\n🔐 Admin users can check the Admin Dashboard for detailed status.",
        category: 'status'
      };
    }

    if (lowerQuery.includes('emergency') || lowerQuery.includes('urgent') || lowerQuery.includes('help')) {
      return {
        content: "🚨 Emergency Contacts:\n\n📞 Police: 100\n🚒 Fire: 101\n🚑 Ambulance: 102\n🚦 Traffic: 1073\n\n⚡ For urgent civic issues, call the department directly using the contact numbers I provided earlier.\n\n📧 For non-urgent issues, use the report form and I'll help you route it properly.",
        category: 'emergency'
      };
    }

    if (lowerQuery.includes('pothole') || lowerQuery.includes('road')) {
      return {
        content: "🚧 Pothole Reporting:\n\n• Category: Pothole\n• Department: Public Works\n• Contact: 1800-180-2468\n• Alt: 011-23392222\n• Expected Resolution: 5-7 days\n\n💡 Make sure to include:\n- Clear photo of the pothole\n- Exact location (use GPS)\n- Size of the pothole\n- Any nearby landmarks",
        category: 'report'
      };
    }

    if (lowerQuery.includes('garbage') || lowerQuery.includes('waste') || lowerQuery.includes('clean') || lowerQuery.includes('dump')) {
      return {
        content: "🗑️ Garbage Issue Reporting:\n\n• Category: Garbage Dump\n• Department: Sanitation\n• Contact: 1800-180-2468\n• Alt: 011-23392222\n• Expected Resolution: 1-2 days\n\n💡 Report:\n- Uncollected garbage\n- Illegal dumping\n- Overflowing bins\n- Missed collection schedules",
        category: 'report'
      };
    }

    if (lowerQuery.includes('light') || lowerQuery.includes('streetlight') || lowerQuery.includes('lamp')) {
      return {
        content: "💡 Streetlight Issue Reporting:\n\n• Category: Broken Streetlight\n• Department: Electricity Board\n• Contact: 1912\n• Alt: 011-23370555\n• Expected Resolution: 2-3 days\n\n💡 Report:\n- Non-functional lights\n- Flickering lights\n- Damaged poles\n- Lights missing",
        category: 'report'
      };
    }

    if (lowerQuery.includes('water') || lowerQuery.includes('leak') || lowerQuery.includes('sewage') || lowerQuery.includes('drain')) {
      return {
        content: "💧 Water/Sewage Issue Reporting:\n\n• Category: Water Leak/Sewage\n• Department: Water Supply\n• Contact: 1800-180-2468\n• Alt: 011-23364444\n• Expected Resolution: 1-3 days\n\n⚠️ Report immediately for:\n- Major leaks\n- Sewage overflow\n- Contaminated water\n- No water supply",
        category: 'report'
      };
    }

    if (lowerQuery.includes('traffic') || lowerQuery.includes('signal') || lowerQuery.includes('jam')) {
      return {
        content: "🚦 Traffic Issue Reporting:\n\n• Category: Traffic Signal\n• Department: Traffic Police\n• Contact: 100 (Emergency)\n• Alt: 011-23370555\n• Expected Resolution: 1-2 days\n\n⚠️ For urgent traffic issues, call 100 directly!\n\n💡 Report:\n- Broken signals\n- Malfunctioning lights\n- Missing signs",
        category: 'report'
      };
    }

    if (lowerQuery.includes('resolved') || lowerQuery.includes('time') || lowerQuery.includes('long') || lowerQuery.includes('how long')) {
      return {
        content: "⏱️ Resolution Timeframes:\n\n📊 Average Resolution Times:\n\n• Streetlights: 2-3 days\n• Potholes: 5-7 days\n• Garbage: 1-2 days\n• Water leaks: 1-3 days\n• Traffic signals: 1-2 days\n• Complex issues: 7-14 days\n\n💡 Tips for faster resolution:\n- Include clear photos\n- Provide exact location\n- Add detailed description\n- Follow up with comments",
        category: 'status'
      };
    }

    if (lowerQuery.includes('hello') || lowerQuery.includes('hi') || lowerQuery.includes('namaste') || lowerQuery.includes('hey')) {
      return {
        content: "👋 Hello! Welcome to NagarSeva!\n\nI'm your AI assistant here to help you with:\n\n📝 Reporting civic issues\n📞 Finding department contacts\n📊 Tracking complaint status\n🚨 Emergency information\n⏱️ Resolution timeframes\n\nWhat would you like to know today?",
        category: 'general'
      };
    }

    if (lowerQuery.includes('thank')) {
      return {
        content: "🙏 You're welcome!\n\nTogether we can make our cities cleaner, safer, and better for everyone. Feel free to ask if you need anything else!\n\n🌟 Remember: Every report counts towards a better community!",
        category: 'general'
      };
    }

    if (lowerQuery.includes('admin') || lowerQuery.includes('dashboard')) {
      return {
        content: "🔐 Admin Dashboard:\n\nThe Admin Dashboard allows authorized personnel to:\n\n📋 View all reported issues\n🔄 Update complaint status\n💬 Reply to comments\n📞 Contact reporters\n🗑️ Delete inappropriate reports\n\n📍 Access: /admin\n🔑 Login required with admin credentials",
        category: 'general'
      };
    }

    return {
      content: "🤔 I'm not sure about that. Here's what I can help with:\n\n📝 How to report issues\n📞 Department contact numbers\n📊 Check complaint status\n🚨 Emergency contacts\n⏱️ Resolution timeframes\n🔐 Admin dashboard info\n\n💡 Try asking about a specific topic or use the quick action buttons below!",
      category: 'general'
    };
  };

  const handleSend = () => {
    if (!inputValue.trim()) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: inputValue,
      timestamp: new Date(),
      category: 'general'
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue("");
    setIsTyping(true);

    setTimeout(() => {
      const { content, category } = getResponse(inputValue);
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        type: 'assistant',
        content,
        timestamp: new Date(),
        category
      };
      setMessages(prev => [...prev, assistantMessage]);
      setIsTyping(false);
    }, 800);
  };

  const handleQuickAction = (action: string) => {
    setInputValue(action);
    setIsOpen(true);
    handleSend();
  };

  const getCategoryIcon = (category?: Message['category']) => {
    switch (category) {
      case 'report': return <FileText className="h-3 w-3" />;
      case 'contact': return <Phone className="h-3 w-3" />;
      case 'status': return <TrendingUp className="h-3 w-3" />;
      case 'emergency': return <AlertCircle className="h-3 w-3" />;
      default: return <Sparkles className="h-3 w-3" />;
    }
  };

  const getCategoryColor = (category?: Message['category']) => {
    switch (category) {
      case 'report': return 'text-blue-500';
      case 'contact': return 'text-green-500';
      case 'status': return 'text-purple-500';
      case 'emergency': return 'text-red-500';
      default: return 'text-primary';
    }
  };

  return (
    <>
      {/* Chat Button */}
      <Button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed bottom-6 right-6 z-50 rounded-full h-14 w-14 shadow-lg transition-all card-hover ${
          isOpen ? 'bg-destructive hover:bg-destructive/90' : 'bg-primary hover:bg-primary/90'
        }`}
        size="icon"
      >
        {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </Button>

      {/* Chat Window */}
      {isOpen && (
        <div className="fixed bottom-24 right-6 w-80 md:w-[420px] bg-card border border-border rounded-xl shadow-2xl z-50 flex flex-col max-h-[600px] card-hover">
          {/* Header */}
          <div className="p-4 border-b border-border bg-gradient-to-r from-primary/10 via-primary/5 to-gold/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/20 to-gold/20 flex items-center justify-center border border-primary/30">
                  <Sparkles className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <div className="font-semibold text-foreground text-sm">NagarSeva Assistant</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <div className="h-2 w-2 rounded-full bg-success" />
                    AI-powered help
                  </div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(false)}
                className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 smooth-scroll bg-gradient-to-b from-background to-secondary/5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className="max-w-[85%]">
                  {msg.type === 'assistant' && msg.category && (
                    <div className={`flex items-center gap-1 mb-1 text-xs ${getCategoryColor(msg.category)}`}>
                      {getCategoryIcon(msg.category)}
                      <span className="capitalize font-medium">{msg.category}</span>
                    </div>
                  )}
                  <div
                    className={`rounded-xl px-4 py-3 text-sm ${
                      msg.type === 'user'
                        ? 'bg-gradient-to-br from-primary to-primary/90 text-primary-foreground shadow-md'
                        : 'bg-gradient-to-br from-secondary/80 to-secondary/60 text-secondary-foreground border border-border/50 shadow-sm'
                    }`}
                  >
                    <div className="whitespace-pre-line leading-relaxed">{msg.content}</div>
                    <div className="flex items-center gap-1 mt-2 text-[10px] opacity-70">
                      <Clock className="h-2.5 w-2.5" />
                      {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="bg-secondary/60 rounded-xl px-4 py-3 text-sm text-muted-foreground">
                  <div className="flex gap-1">
                    <div className="h-2 w-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="h-2 w-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="h-2 w-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Input */}
          <div className="p-4 border-t border-border bg-gradient-to-r from-background to-secondary/10">
            <div className="flex gap-2">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Ask me anything..."
                className="flex-1 text-sm border-primary/30 focus:border-primary focus:ring-primary/20"
              />
              <Button
                size="icon"
                onClick={handleSend}
                disabled={!inputValue.trim() || isTyping}
                className="bg-primary hover:bg-primary/90 h-10 w-10 shadow-md"
              >
                {isTyping ? <Clock className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
            <div className="flex gap-1.5 mt-3 flex-wrap">
              <Badge
                variant="outline"
                className="text-[10px] cursor-pointer hover:bg-primary/10 hover:border-primary/30 transition-all"
                onClick={() => setInputValue("How to report?")}
              >
                <FileText className="h-2.5 w-2.5 mr-1" />
                Report
              </Badge>
              <Badge
                variant="outline"
                className="text-[10px] cursor-pointer hover:bg-success/10 hover:border-success/30 transition-all"
                onClick={() => setInputValue("Contact numbers")}
              >
                <Phone className="h-2.5 w-2.5 mr-1" />
                Contact
              </Badge>
              <Badge
                variant="outline"
                className="text-[10px] cursor-pointer hover:bg-purple-500/10 hover:border-purple-500/30 transition-all"
                onClick={() => setInputValue("Check status")}
              >
                <TrendingUp className="h-2.5 w-2.5 mr-1" />
                Status
              </Badge>
              <Badge
                variant="outline"
                className="text-[10px] cursor-pointer hover:bg-destructive/10 hover:border-destructive/30 transition-all text-destructive"
                onClick={() => setInputValue("Emergency contacts")}
              >
                <AlertCircle className="h-2.5 w-2.5 mr-1" />
                Emergency
              </Badge>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
