import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { LogOut, Users, MessageSquare, Copy, Check, Send } from "lucide-react";
import { toast } from "sonner";

interface User {
  id: string;
  full_name: string;
  email: string;
}

interface Message {
  id: string;
  message: string;
  sender_type: string; // 'user' | 'admin' | 'ai'
  created_at: string;
  user_id: string;
  business_id?: string;
}

const avatarColor = (seed: string) => {
  // simple deterministic color pick for avatars
  const colors = ["bg-indigo-500", "bg-emerald-500", "bg-rose-500", "bg-yellow-500", "bg-sky-500", "bg-fuchsia-500"];
  let s = 0;
  for (let i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) % colors.length;
  return colors[s];
};

const BusinessDashboard = () => {
  const navigate = useNavigate();
  const [businessCode, setBusinessCode] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replyMessage, setReplyMessage] = useState("");
  const [useAI, setUseAI] = useState(true);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [businessId, setBusinessId] = useState("");

  // refs
  const processedMessagesRef = useRef<Set<string>>(new Set());
  const useAIRef = useRef<boolean>(useAI);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    checkAuth();
    loadBusinessData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    useAIRef.current = useAI;
  }, [useAI]);

  useEffect(() => {
    if (selectedUser && businessId) {
      loadMessages(selectedUser.id);
      loadChatPreference(selectedUser.id);
      const unsubscribe = subscribeToMessages(selectedUser.id);
      return unsubscribe;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUser, businessId]);

  // auto-scroll when messages change (only if user is already near bottom)
  useEffect(() => {
    // small heuristic: auto-scroll if container is near bottom or new message is from admin/ai
    const el = messagesContainerRef.current;
    if (!el) return;

    const isNearBottom = Math.abs(el.scrollHeight - el.scrollTop - el.clientHeight) < 200;
    if (isNearBottom) {
      scrollToBottom();
    }
    // if last message is sent by admin/ai also scroll to bottom
    const last = messages[messages.length - 1];
    if (last && (last.sender_type === "admin" || last.sender_type === "ai")) {
      scrollToBottom();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    // prefer messagesEndRef
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior });
      return;
    }
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior });
    }
  };

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/business/login");
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("user_type")
      .eq("id", user.id)
      .single();

    if (profile?.user_type !== "business_owner") {
      navigate("/");
    }
  };

  const loadBusinessData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: business } = await supabase
        .from("businesses")
        .select("id, business_code, business_name")
        .eq("owner_user_id", user.id)
        .single();

      if (business) {
        setBusinessCode(business.business_code);
        setBusinessId(business.id);

        const { data: usersData } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .eq("business_id", business.id)
          .eq("user_type", "user");

        if (usersData) {
          setUsers(usersData);
        }
      }
    } catch (error) {
      console.error("Error loading business data:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (userId: string) => {
    const { data } = await supabase
      .from("chat_messages")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });

    if (data) {
      setMessages(data);
    }
  };

  const loadChatPreference = async (userId: string) => {
    const { data } = await supabase
      .from("chat_preferences")
      .select("use_ai_reply")
      .eq("user_id", userId)
      .eq("business_id", businessId)
      .single();

    if (data) {
      setUseAI(data.use_ai_reply);
      useAIRef.current = data.use_ai_reply;
    }
  };

  const subscribeToMessages = (userId: string) => {
    const channel = supabase
      .channel(`messages-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `user_id=eq.${userId}`,
        },
        async (payload) => {
          const newMsg = payload.new as Message;
          setMessages((prev) => [...prev, newMsg]);

          if (newMsg.sender_type === "user" && useAIRef.current) {
            if (!processedMessagesRef.current.has(newMsg.id)) {
              processedMessagesRef.current.add(newMsg.id);
              try {
                await callAIReply(newMsg);
              } catch (err) {
                console.error("AI reply failed for message:", newMsg.id, err);
              }
            }
          } else {
            if (newMsg.sender_type === "user" && !useAIRef.current) {
              console.info("AI disabled — awaiting manual reply", newMsg.id);
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const processPendingAIReplies = async () => {
    if (!selectedUser) return;
    if (!useAIRef.current) return;

    try {
      const msgs = [...messages];
      for (let i = 0; i < msgs.length; i++) {
        const m = msgs[i];
        if (m.sender_type !== "user") continue;
        if (processedMessagesRef.current.has(m.id)) continue;

        const hasAIReply = msgs.some(
          (x) =>
            x.sender_type === "ai" &&
            new Date(x.created_at).getTime() > new Date(m.created_at).getTime()
        );

        if (!hasAIReply) {
          if (!useAIRef.current) break;
          processedMessagesRef.current.add(m.id);
          await callAIReply(m);
        }
      }
    } catch (err) {
      console.error("Error processing pending AI replies", err);
    }
  };

  const callAIReply = async (userMsg: Message) => {
    try {
      toast("Generating AI reply...");
      const res = await fetch("http://0.0.0.0:8000/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userMessage: userMsg.message,
          userId: userMsg.user_id,
          businessId: businessId,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`AI API error: ${res.status} ${text}`);
      }

      const json = await res.json();
      const aiText: string = json.aiReply ?? json.reply ?? json.message ?? "";

      if (!aiText) throw new Error("Empty AI response");

      const { error } = await supabase.from("chat_messages").insert({
        user_id: userMsg.user_id,
        business_id: businessId,
        message: aiText,
        sender_type: "ai",
      });

      if (error) throw error;
      toast.success("AI replied");
    } catch (error) {
      console.error("callAIReply error:", error);
      toast.error("AI reply failed");
      // optionally allow retry
      // processedMessagesRef.current.delete(userMsg.id);
    }
  };

  const handleAIToggle = async (checked: boolean) => {
    if (!selectedUser) return;
    setUseAI(checked);
    useAIRef.current = checked;

    const { error } = await supabase
      .from("chat_preferences")
      .update({ use_ai_reply: checked })
      .eq("user_id", selectedUser.id)
      .eq("business_id", businessId);

    if (error) {
      toast.error("Failed to update AI preference");
      setUseAI(!checked);
      useAIRef.current = !checked;
    } else {
      toast.success(checked ? "AI replies enabled" : "Manual replies enabled");
      if (checked) processPendingAIReplies();
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser || !replyMessage.trim()) return;
    try {
      const { error } = await supabase.from("chat_messages").insert({
        user_id: selectedUser.id,
        business_id: businessId,
        message: replyMessage,
        sender_type: "admin",
      });
      if (error) throw error;
      setReplyMessage("");
      toast.success("Reply sent!");
      // scroll immediately to bottom after sending
      setTimeout(() => scrollToBottom("smooth"), 100);
    } catch (error) {
      console.error("Error sending reply:", error);
      toast.error("Failed to send reply");
    }
  };

  const copyBusinessCode = () => {
    navigator.clipboard.writeText(businessCode);
    setCopied(true);
    toast.success("Business code copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5">
      <div className="container mx-auto p-4 h-screen flex flex-col">
        {/* Header */}
        <Card className="p-4 mb-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div>
                <h1 className="text-2xl font-bold bg-gradient-to-r from-primary to-primary-glow bg-clip-text text-transparent">
                  Business Dashboard
                </h1>
                <p className="text-sm text-muted-foreground mt-1">
                  Manage chats & AI replies
                </p>
              </div>
              <div className="flex items-center gap-2">
                <p className="text-sm text-muted-foreground">Your Business Code:</p>
                <Badge variant="secondary" className="font-mono text-sm">
                  {businessCode}
                </Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={copyBusinessCode}
                  className="h-7 w-7 p-0"
                >
                  {copied ? <Check className="h-3 w-3 text-primary" /> : <Copy className="h-3 w-3" />}
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={handleLogout}>
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </Card>

        {/* Main Content */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 min-h-0">
          {/* Users List */}
          <Card className="p-4 flex flex-col">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold">Users ({users.length})</h2>
            </div>

            <ScrollArea className="flex-1">
              {users.length === 0 ? (
                <div className="text-sm text-muted-foreground text-center py-8">
                  No users yet. Share your business code!
                </div>
              ) : (
                <div className="space-y-2">
                  {users.map((user) => (
                    <button
                      key={user.id}
                      className={`w-full text-left p-3 rounded-md transition-shadow flex items-center gap-3 ${
                        selectedUser?.id === user.id ? "bg-primary/5 border border-primary" : "hover:shadow-sm"
                      }`}
                      onClick={() => {
                        setSelectedUser(user);
                        processedMessagesRef.current = new Set();
                        // small UX: clear messages while loading
                        setMessages([]);
                      }}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white ${avatarColor(user.id)}`}>
                        {user.full_name?.split(" ").map((n) => n[0]).slice(0,2).join("")}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <p className="font-medium">{user.full_name}</p>
                        </div>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>
          </Card>

          {/* Chat Area */}
          <Card className="md:col-span-2 p-0 flex flex-col overflow-hidden">
            {selectedUser ? (
              <>
                {/* sticky header */}
                <div className="p-4 border-b sticky top-0 bg-background z-10 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white ${avatarColor(selectedUser.id)}`}>
                      {selectedUser.full_name?.split(" ").map((n) => n[0]).slice(0,2).join("")}
                    </div>
                    <div>
                      <div className="font-medium">{selectedUser.full_name}</div>
                      <div className="text-xs text-muted-foreground">Active conversation</div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Label htmlFor="ai-toggle" className="text-sm">
                      {useAI ? "AI Replies" : "Manual Replies"}
                    </Label>
                    <Switch id="ai-toggle" checked={useAI} onCheckedChange={handleAIToggle} />
                  </div>
                </div>

                {/* messages container */}
                <div className="flex-1 min-h-0">
                  <div
                    ref={messagesContainerRef}
                    className="h-full overflow-auto px-6 py-4 space-y-4"
                    style={{ maxHeight: "calc(100vh - 220px)" }} // ensures it fits well on smaller screens
                  >
                    <div className="flex flex-col gap-3">
                      {messages.length === 0 && (
                        <div className="text-sm text-muted-foreground text-center py-12">
                          No messages yet — when users message, they'll show up here.
                        </div>
                      )}

                      {messages.map((msg) => {
                        const isUser = msg.sender_type === "user";
                        const isAI = msg.sender_type === "ai";
                        const isAdmin = msg.sender_type === "admin";
                        return (
                          <div
                            key={msg.id}
                            className={`flex items-end ${isUser ? "justify-start" : "justify-end"}`}
                          >
                            {isUser && (
                              <div className="mr-3">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white ${avatarColor(msg.user_id)}`}>
                                  {selectedUser.full_name?.split(" ").map((n) => n[0]).slice(0,2).join("")}
                                </div>
                              </div>
                            )}

                            <div
                              className={`max-w-[75%] p-3 rounded-lg break-words ${
                                isUser
                                  ? "bg-secondary text-secondary-foreground"
                                  : isAI
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-primary text-primary-foreground"
                              }`}
                            >
                              <div className="text-sm">{msg.message}</div>
                              <div className="text-xs opacity-70 mt-1 text-right">
                                {isAI ? "AI" : isAdmin ? "You" : "User"} •{" "}
                                {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      <div ref={messagesEndRef} />
                    </div>
                  </div>
                </div>

                {/* sticky input */}
                <div className="p-4 border-t bg-background sticky bottom-0 z-10">
                  <form onSubmit={handleSendReply} className="flex gap-2 items-center">
                    <Input
                      placeholder={useAI ? "AI will respond automatically" : "Type your reply..."}
                      value={replyMessage}
                      onChange={(e) => setReplyMessage(e.target.value)}
                      disabled={useAI}
                      className="flex-1"
                    />
                    <Button type="submit" disabled={useAI || !replyMessage.trim()}>
                      <Send className="w-4 h-4" />
                    </Button>
                  </form>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-muted-foreground p-8">
                <div className="text-center">
                  <MessageSquare className="mx-auto mb-4 w-12 h-12 text-primary" />
                  <h3 className="text-lg font-semibold">Select a user to open the chat</h3>
                  <p className="text-sm text-muted-foreground mt-2">Click any user on the left to view conversation and reply.</p>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default BusinessDashboard;
